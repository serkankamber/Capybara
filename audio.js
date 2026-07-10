// --- AUDIO ENGINE ---

let speechEnabled = true;

// Sound FX Synth using Web Audio API
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// Sound FX files database using Howler.js
const sounds = {};

// Initialize Howler sounds if Howl is loaded
if (typeof Howl !== 'undefined') {
    const soundFiles = {
        click: 'click',
        correct: 'correct',
        wrong: 'wrong',
        levelup: 'levelup'
    };
    
    Object.keys(soundFiles).forEach(key => {
        sounds[key] = new Howl({
            src: [`sounds/${soundFiles[key]}.mp3`, `sounds/${soundFiles[key]}.ogg`],
            html5: false,
            volume: 0.8,
            onloaderror: () => console.log(`Sound file "${soundFiles[key]}" not found. Falling back to Synth.`),
            playerror: () => playSynthSound(key)
        });
    });
}

function playSound(type) {
    if (typeof Howl !== 'undefined' && sounds[type] && sounds[type].state() === 'loaded') {
        sounds[type].play();
    } else {
        playSynthSound(type);
    }
}

function playSynthSound(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'correct') {
        osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
        osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.25);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
    } else if (type === 'wrong') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, audioCtx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.3);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'click') {
        osc.frequency.setValueAtTime(300, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.08);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
    } else if (type === 'levelup') {
        [261.63, 329.63, 392.00, 523.25].forEach((freq, idx) => {
            const o = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            o.connect(g);
            g.connect(audioCtx.destination);
            o.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.1);
            g.gain.setValueAtTime(0.1, audioCtx.currentTime + idx * 0.1);
            g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + idx * 0.1 + 0.3);
            o.start(audioCtx.currentTime + idx * 0.1);
            o.stop(audioCtx.currentTime + idx * 0.1 + 0.3);
        });
    }
}

// Toggle Voice Mode
function toggleVoice() {
    playSound('click');
    speechEnabled = !speechEnabled;
    const btn = document.getElementById('btnVoice');
    if (!btn) return;
    if (speechEnabled) {
        btn.innerHTML = "🔊 Ses Açık";
        btn.style.background = "#ff7675";
    } else {
        btn.innerHTML = "🔇 Ses Kapalı";
        btn.style.background = "#b2bec3";
        if (window.speechSynthesis) window.speechSynthesis.cancel();
    }
}

// Speak Text Engine
function speakText(text) {
    if (!speechEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'tr-TR';
    utterance.rate = 0.95; // Slightly slower for children
    const voices = window.speechSynthesis.getVoices();
    const trVoice = voices.find(v => v.lang.includes('tr') || v.lang.includes('TR'));
    if (trVoice) utterance.voice = trVoice;
    window.speechSynthesis.speak(utterance);
}

// Force voice pre-loading
if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
    };
    window.speechSynthesis.getVoices();
}
