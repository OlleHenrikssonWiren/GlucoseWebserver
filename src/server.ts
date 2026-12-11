import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import path from "path";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { promisify } from "node:util";

const app = express();
app.set("trust proxy", "loopback");
const SECRET_PATH: string =  process.env.SECRET_PATH || "thisLONG_PATH";
const ALARM_PIN: string = process.env.ALARM_PIN || "SECRET_PIN";
const piUrl = process.env.PI_ALARM_URL;
const piSecret = process.env.PI_SECRET;
const PORT: number = Number(process.env.PORT) || 8000

const alarmLimit = rateLimit({
    windowMs: 60_000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: true,
    message: {error: "Too many requests, try again later!"},
});

const pinLimit = rateLimit({
    windowMs: 15 * 60_000,
    limit: 5,
    skipSuccessfulRequests: true,
    message: {error: "Too many failed attempts, locked for 15 minutes"}
})

const scrypt = promisify(crypto.scrypt);

async function hashPin(pin: string): Promise<string> {
    const salt = crypto.randomBytes(16);

    const hash = await scrypt(pin, salt, 64) as Buffer;

    return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

// checka om PIN korrekt
async function pinMatches(input: unknown): Promise<boolean> {
    if (typeof input !== "string") return false;
    const [saltHex, hashHex] = ALARM_PIN.split(":");
    
    if (!saltHex || !hashHex) return false;

    const salt = Buffer.from(saltHex, "hex");
    const correctHash = Buffer.from(hashHex, "hex");

    if (salt.length !== 16 || correctHash.length !== 64) {
        return false;
    }
    const inputHash = await scrypt(input, salt, 64) as Buffer;
    return crypto.timingSafeEqual(inputHash, correctHash);
}

app.use(express.urlencoded({extended: true}));
app.use(express.json({ limit: "1kb" }));   // reject oversized bodies
app.disable("x-powered-by");
app.use((req, _res, next) => {
    console.log("IP:", req.ip);
    console.log("Socket IP:", req.socket.remoteAddress);
    console.log("Forwarded:", req.headers["x-forwarded-for"]);
    next();
});

let alarmActive: boolean = false;


// Logga requests 
app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(`requestCall: ${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
})

// CADDY HANDLES GETS |||  POST routes ////

app.post("/api/alarm", alarmLimit, pinLimit, async (req, res) => {
    if (!(await pinMatches(req.body?.pin))) {
        return res.status(401).json({error: "Wrong pincode"})
    }
    if(alarmActive) {
        return res.status(409).json({error: "Alarm is already being sent!"}); 
    }
    alarmActive = true;
    const pin = req.body?.pin;
    try {

        if (!piUrl || !piSecret) {
            throw new Error("Missing pi configs");
        }

        const response = await fetch(`${piUrl}/alarm`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${piSecret}`
            },
            body: JSON.stringify({ pin }),
            signal: AbortSignal.timeout(5000)
        })

        if (!response.ok) {
            throw new Error(`Raspberry HTTP ${response.status}`);
        }

        const result: unknown = await response.json();

        return res.json({
            ok: true,
            message: "Alarm triggered",
            alarm: result
        })
    }
    catch(err: unknown) {
        console.error("Failed to trigger pi Alarm", err)

        return res.status(502).json({
            error: "Could not find alarm"
        });
    } finally {
        alarmActive = false;
    }
    
})
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);                           // details stay in your server logs
  res.status(500).json({ error: "Internal server error" });
});
app.listen(PORT, "127.0.0.1", () => {
  console.log("Started on port:", PORT);
  
});
