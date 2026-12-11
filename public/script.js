console.log("local script!");

const larmBtn = document.getElementById("alarmBtn");
const textEls = larmBtn.querySelectorAll(".label, .fill");
const pinForm = document.getElementById("pinForm");
const pinInput = document.getElementById("pinInput");

console.log(larmBtn.dataset.hold)
const holdTime = Number(larmBtn.dataset.hold) || 1500;
larmBtn.style.setProperty("--hold-ms", holdTime + "ms");

let timer = null;
let busy = false; 
let holdCompleted = false; // true only when a hold finished and triggered the submit

function updateText(text) {
    textEls.forEach(element => {
        element.textContent = text
    });
}

function resetButton(delay) {
  setTimeout(() => {
    larmBtn.classList.remove("done");
    updateText("Håll in för att larma!");
    larmBtn.style.minWidth = "";
    busy = false;
  }, delay);
}

function bootAlarm() { // när larm startar
    if (timer || busy) return;
    larmBtn.classList.add("holding");
    timer = setTimeout(competeAlarm, holdTime);
}

function cancelAlarm() { // om det avbryts tidigt
    clearTimeout(timer);
    timer = null;
    larmBtn.classList.remove("holding");
    console.log("cancelled hold!")
}


function competeAlarm() { // när håll ner är klart
    timer = null;
        larmBtn.classList.remove("holding");
    larmBtn.classList.add("done")
    larmBtn.style.minWidth = larmBtn.offsetWidth + "px"; 
    if (!pinInput.value) {
        busy = true;
        updateText("Ange Pin");
        resetButton(1500);
        return;
    }
    holdCompleted = true;
    pinForm.requestSubmit(); // submitta formulär när knappen e nedtryckt
}

async function sendAlarm() { // för att skicka POST och få tillbaka för användare
    return fetch("/api/alarm", {
        method: "POST",
        headers: {"Content-Type": "Application/json"},
        body: JSON.stringify({action: "larm", pin: pinInput.value}) 
    })
}

pinForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!holdCompleted || busy) return; 
  holdCompleted = false;
  busy = true;
  updateText("Skickar...");    
    try { // ge feedback till användare
        const res = await sendAlarm();
        if (res.status === 401) updateText("fel Pin!");
        else if (res.status === 429) updateText("För många försök, vänta 15 minuter");
        else if (res.status === 409) updateText("Larmet är redan skickat!");
        else if (!res.ok) throw new Error("Status ", res.status);
        else updateText("Larmet är skickat!");
    }
    catch (err){
        console.log(err)
        updateText("Något gick fel, försök igen!")
    }

    resetButton(2000);
});

// Mouse and touch
larmBtn.addEventListener("pointerdown", bootAlarm);
larmBtn.addEventListener("pointerup", cancelAlarm);
larmBtn.addEventListener("pointerleave", cancelAlarm);
larmBtn.addEventListener("pointercancel", cancelAlarm);
larmBtn.addEventListener("contextmenu", (e) => e.preventDefault());

 // Keyboard (hold Space or Enter)
larmBtn.addEventListener("keydown", (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
    e.preventDefault();
    bootAlarm();
    }
});
larmBtn.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") cancelAlarm();
});
larmBtn.addEventListener("blur", cancelAlarm);
