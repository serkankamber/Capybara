// --- GAME STATE & MECHANICS ---

let autoNextEnabled = true;
let gameState = {
    score: 0,
    combo: 0,
    unlockedIslands: [1, 2, 3, 4, 5],
    unlockedItems: [], // IDs of unlocked proverbs/idioms
    activeIsland: 1,
    activeQuestionIndex: 0,
    currentQuestionsPool: [],
    canAnswer: true,
    albumTab: 'proverbs'
};

// Load progress from LocalStorage
function loadProgress() {
    if (localStorage.getItem('kelime_gezgini_save')) {
        try {
            gameState = JSON.parse(localStorage.getItem('kelime_gezgini_save'));
            // Backwards compatibility for badges & streak
            if (!gameState.badges) {
                gameState.badges = {
                    speedy: false,
                    flawless: false,
                    monster: false,
                    combo: false,
                    wise: false,
                    streak: false
                };
            }
            if (!gameState.lastPlayedDate) gameState.lastPlayedDate = null;
            if (!gameState.loginStreak) gameState.loginStreak = 1;
            if (gameState.mistakesInActiveIsland === undefined) gameState.mistakesInActiveIsland = 0;
            if (gameState.arcadeHighscore === undefined) gameState.arcadeHighscore = 0;
            // Shop state wrapper
            if (!gameState.shop) {
                gameState.shop = {
                    owned: [],
                    equipped: []
                };
            }
        } catch (e) {
            console.error("Save corrupted, reset state.");
            resetState();
        }
    } else {
        resetState();
    }
    // Test aşaması: Tüm adaları açık tut
    gameState.unlockedIslands = [1, 2, 3, 4, 5];
}

function resetState() {
    gameState.badges = {
        speedy: false,
        flawless: false,
        monster: false,
        combo: false,
        wise: false,
        streak: false
    };
    gameState.lastPlayedDate = null;
    gameState.loginStreak = 1;
    gameState.mistakesInActiveIsland = 0;
    gameState.shop = {
        owned: [],
        equipped: []
    };
}

// Save progress to LocalStorage
function saveProgress() {
    localStorage.setItem('kelime_gezgini_save', JSON.stringify(gameState));
    updateStatsUI();
}

function resetProgress() {
    if (confirm("Tüm ilerlemeni ve çıkartmalarını sıfırlamak istiyor musun?")) {
        gameState = {
            score: 0,
            combo: 0,
            unlockedIslands: [1],
            unlockedItems: [],
            activeIsland: 1,
            activeQuestionIndex: 0,
            currentQuestionsPool: [],
            canAnswer: true,
            albumTab: 'proverbs'
        };
        resetState();
        localStorage.removeItem('kelime_gezgini_save');
        localStorage.removeItem('kelime_gezgini_canvas_save');
        window.location.reload();
    }
}

function checkLoginStreak() {
    if (!gameState.badges) {
        gameState.badges = { speedy:false, flawless:false, monster:false, combo:false, wise:false, streak:false };
    }
    const today = new Date().toDateString();
    const lastDate = gameState.lastPlayedDate;
    if (lastDate) {
        const diffTime = Math.abs(new Date(today) - new Date(lastDate));
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
            gameState.loginStreak = (gameState.loginStreak || 1) + 1;
            if (gameState.loginStreak >= 3) {
                unlockBadge('streak');
            }
        } else if (diffDays > 1) {
            gameState.loginStreak = 1;
        }
    } else {
        gameState.loginStreak = 1;
    }
    gameState.lastPlayedDate = today;
    saveProgress();
}

// UI Stats Update
function updateStatsUI() {
    const scoreVal = document.getElementById('scoreVal');
    const comboVal = document.getElementById('comboVal');
    if (scoreVal) scoreVal.innerText = gameState.score;
    if (comboVal) comboVal.innerText = gameState.combo;
    
    const rankBadge = document.getElementById('rankBadge');
    if (rankBadge) {
        if (gameState.score >= 1200) rankBadge.innerHTML = "🧙‍♂️ Kelime Başkomiseri";
        else if (gameState.score >= 800) rankBadge.innerHTML = "🕵️‍♂️ Bilge Dedektif";
        else if (gameState.score >= 400) rankBadge.innerHTML = "🔎 Kasaba Hafiyesi";
        else if (gameState.score >= 150) rankBadge.innerHTML = "🕵️ Çırak Dedektif";
        else rankBadge.innerHTML = "🔍 Stajyer Dedektif";
    }

    // Map lock/unlock rendering
    for (let i = 1; i <= 5; i++) {
        const el = document.getElementById(`island${i}`);
        if (el) {
            if (gameState.unlockedIslands.includes(i)) {
                el.classList.remove('locked');
            } else {
                el.classList.add('locked');
            }
        }
    }
}

// Navigation and Island Selection
function selectIsland(num) {
    playSound('click');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (!gameState.unlockedIslands.includes(num)) {
        // Animate warning on locked node
        gsap.to(`#island${num}`, { x: 10, yoyo: true, repeat: 5, duration: 0.05 });
        return;
    }

    gameState.activeIsland = num;
    gameState.activeQuestionIndex = 0;
    gameState.mistakesInActiveIsland = 0;
    
    // Generate Questions pool for selected Island/Mode
    generateQuestionsPool(num);

    // Transition Screen
    gsap.to('#mapScreen', { opacity: 0, duration: 0.3, onComplete: () => {
        document.getElementById('mapScreen').classList.add('hidden');
        document.getElementById('gameScreen').classList.remove('hidden');
        document.getElementById('gameScreen').style.opacity = 0;
        gsap.to('#gameScreen', { opacity: 1, duration: 0.3 });
        loadQuestion();
    }});
}

function backToMap() {
    playSound('click');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    gsap.to(['#gameScreen', '#endScreen'], { opacity: 0, duration: 0.3, onComplete: () => {
        document.getElementById('gameScreen').classList.add('hidden');
        document.getElementById('endScreen').classList.add('hidden');
        document.getElementById('mapScreen').classList.remove('hidden');
        document.getElementById('mapScreen').style.opacity = 0;
        gsap.to('#mapScreen', { opacity: 1, duration: 0.3 });
        updateStatsUI();
    }});
}

// Question Pool Generator
function generateQuestionsPool(island) {
    gameState.currentQuestionsPool = [];
    let items = [];

    // Mix or select specific types based on island mode
    if (island === 1) {
        // Emoji Ormanı - uses 15 items with Emoji configuration
        const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
        items = allItems.filter(x => x.emojis).sort(() => 0.5 - Math.random()).slice(0, 15);
    } else if (island === 2) {
        // Olay Yeri - scenario base, 15 items
        const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
        items = allItems.filter(x => x.scenario).sort(() => 0.5 - Math.random()).slice(0, 15);
    } else if (island === 3) {
        // Ayırma Tapınağı - 20 items (Proverbs vs Idioms)
        const allProverbs = DATABASE.proverbs.sort(() => 0.5 - Math.random()).slice(0, 10);
        const allIdioms = DATABASE.idioms.sort(() => 0.5 - Math.random()).slice(0, 10);
        items = [...allProverbs, ...allIdioms].sort(() => 0.5 - Math.random());
    } else if (island === 4) {
        // Köprü Geçidi - Fill in the blank, 15 items
        const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
        items = allItems.filter(x => x.fill).sort(() => 0.5 - Math.random()).slice(0, 15);
    } else if (island === 5) {
        // Bilge Sınavı - 20 random items mixing all gameplay styles
        const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
        items = allItems.sort(() => 0.5 - Math.random()).slice(0, 20);
    }

    gameState.currentQuestionsPool = items;
}

// Load Question Details
function loadQuestion() {
    gameState.canAnswer = true;
    gameState.questionStartTime = Date.now();
    
    const hintBox = document.getElementById('hintBox');
    const meaningBox = document.getElementById('meaningBox');
    const btnNextQuestion = document.getElementById('btnNextQuestion');
    
    if (hintBox) hintBox.style.display = 'none';
    if (meaningBox) meaningBox.style.display = 'none';
    if (btnNextQuestion) btnNextQuestion.classList.add('hidden');
    
    const data = gameState.currentQuestionsPool[gameState.activeQuestionIndex];
    if (!data) return;

    const qTag = document.getElementById('qTag');
    const qEmoji = document.getElementById('qEmoji');
    const qText = document.getElementById('qText');
    const grid = document.getElementById('optionsGrid');
    const sortArea = document.getElementById('sortingArea');

    if (qTag) qTag.innerText = `ADA ${gameState.activeIsland} • GÖREV ${gameState.activeQuestionIndex + 1} / ${gameState.currentQuestionsPool.length}`;

    animateMascot('think');

    // Setup layouts based on Island Mode
    if (gameState.activeIsland === 3) {
        // Sorting Mode
        if (qEmoji) qEmoji.classList.add('hidden');
        if (qText) {
            qText.classList.remove('hidden');
            qText.innerHTML = `« ${data.text} »`;
        }
        if (grid) grid.classList.add('hidden');
        if (sortArea) sortArea.classList.remove('hidden');
    } else {
        // Default MCQ Mode
        if (sortArea) sortArea.classList.add('hidden');
        if (grid) {
            grid.classList.remove('hidden');
            grid.innerHTML = '';
        }

        let correctOpt = data.text;
        let options = [];

        if (gameState.activeIsland === 1) {
            // Emoji Mode
            if (qEmoji) {
                qEmoji.classList.remove('hidden');
                qEmoji.innerText = data.emojis || "🧩";
            }
            if (qText) qText.classList.add('hidden');
            options = generateMCQOptions(correctOpt, data.type);
        } else if (gameState.activeIsland === 2) {
            // Scenario Mode
            if (qEmoji) qEmoji.classList.add('hidden');
            if (qText) {
                qText.classList.remove('hidden');
                qText.innerText = data.scenario || data.meaning;
            }
            options = generateMCQOptions(correctOpt, data.type);
        } else if (gameState.activeIsland === 4) {
            // Fill in the blank Mode (Faz 2: Drag and Drop)
            if (qEmoji) qEmoji.classList.add('hidden');
            if (qText) {
                qText.classList.remove('hidden');
                qText.innerHTML = data.fill.replace("___", `<span class="drop-zone" id="bridgeDropZone">❓</span>`);
            }
            
            correctOpt = data.fillOpt[0];
            options = [...data.fillOpt].sort(() => 0.5 - Math.random());
            renderWordStones(options, correctOpt);

            // Animate box loading
            gsap.fromTo('.question-card', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.7)" });
            setTimeout(() => { speakQuestion(data); }, 500);
            return;
        } else if (gameState.activeIsland === 5) {
            // Mix Mode (Dynamic layout depending on question attributes)
            const coin = Math.random();
            if (coin < 0.33 && data.emojis) {
                if (qEmoji) {
                    qEmoji.classList.remove('hidden');
                    qEmoji.innerText = data.emojis;
                }
                if (qText) qText.classList.add('hidden');
                options = generateMCQOptions(correctOpt, data.type);
            } else if (coin < 0.66 && data.fill) {
                if (qEmoji) qEmoji.classList.add('hidden');
                if (qText) {
                    qText.classList.remove('hidden');
                    qText.innerHTML = data.fill.replace("___", `<span class="drop-zone" id="bridgeDropZone">❓</span>`);
                }
                correctOpt = data.fillOpt[0];
                options = [...data.fillOpt].sort(() => 0.5 - Math.random());
                renderWordStones(options, correctOpt);

                // Animate box loading
                gsap.fromTo('.question-card', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.7)" });
                setTimeout(() => { speakQuestion(data); }, 500);
                return;
            } else {
                if (qEmoji) qEmoji.classList.add('hidden');
                if (qText) {
                    qText.classList.remove('hidden');
                    qText.innerText = data.scenario || data.meaning;
                }
                options = generateMCQOptions(correctOpt, data.type);
            }
        }

        // Populate options buttons
        if (grid) {
            options.forEach(optText => {
                const btn = document.createElement('button');
                btn.className = 'btn-option';
                btn.innerText = optText;
                btn.onclick = () => checkMCQAnswer(optText, correctOpt, btn);
                grid.appendChild(btn);
            });
        }
    }

    // GSAP animate question box loading
    gsap.fromTo('.question-card', { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: "back.out(1.7)" });
    
    // Voice reading
    setTimeout(() => { speakQuestion(data); }, 500);
}

// Generate random options for multiple choices
function generateMCQOptions(correctVal, type) {
    const list = type === 'atasozu' ? DATABASE.proverbs : DATABASE.idioms;
    const filtered = list.filter(item => item.text !== correctVal);
    const shuffled = filtered.sort(() => 0.5 - Math.random()).slice(0, 2);
    const options = [correctVal, shuffled[0].text, shuffled[1].text];
    return options.sort(() => 0.5 - Math.random());
}

// Check MCQ Answers
function checkMCQAnswer(selected, correct, element) {
    if (!gameState.canAnswer) return;
    gameState.canAnswer = false;

    const isCorrect = selected === correct;
    handleFeedback(isCorrect, element);
}

// Check Sorting Chests
function handleSortChoice(chosenType) {
    if (!gameState.canAnswer) return;
    gameState.canAnswer = false;

    const data = gameState.currentQuestionsPool[gameState.activeQuestionIndex];
    const isCorrect = data.type === chosenType;
    
    const clickedEl = document.querySelector(`.${chosenType}-bin`);
    handleFeedback(isCorrect, clickedEl);
}

// Common Feedback Handler
function handleFeedback(isCorrect, targetElement) {
    const data = gameState.currentQuestionsPool[gameState.activeQuestionIndex];
    
    if (isCorrect) {
        playSound('correct');
        animateMascot('happy');
        if (targetElement) targetElement.classList.add('correct');
        
        // Add sticker to unlocked list
        if (!gameState.unlockedItems.includes(data.id)) {
            gameState.unlockedItems.push(data.id);
        }

        gameState.combo++;
        let points = 10 + (gameState.combo > 2 ? Math.min(gameState.combo * 2, 20) : 0);
        gameState.score += points;

        confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.8 }
        });

        speakText(`Doğru cevap! ${data.text}. Anlamı: ${data.meaning}`);

        // Badge Checks
        const elapsed = (Date.now() - gameState.questionStartTime) / 1000;
        if (elapsed <= 5) unlockBadge('speedy');
        if (gameState.unlockedItems.length >= 20) unlockBadge('monster');
        if (gameState.combo >= 5) unlockBadge('combo');

    } else {
        playSound('wrong');
        animateMascot('sad');
        if (targetElement) targetElement.classList.add('wrong');
        gameState.combo = 0;
        gameState.mistakesInActiveIsland++;
        speakText("Yanlış cevap. Tekrar dene!");
    }

    saveProgress();

    if (autoNextEnabled) {
        setTimeout(() => {
            advanceQuestion();
        }, 2200);
    } else {
        const btnNext = document.getElementById('btnNextQuestion');
        if (btnNext) {
            btnNext.classList.remove('hidden');
            gsap.fromTo('#btnNextQuestion', { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.5)" });
        }
    }
}

// Finalize Island Levels
function finishIsland() {
    // Flawless explorer & Wise wanderer check
    if (gameState.mistakesInActiveIsland === 0) unlockBadge('flawless');
    if (gameState.activeIsland === 5) unlockBadge('wise');

    // Unlock next Island
    const nextIsland = gameState.activeIsland + 1;
    if (nextIsland <= 5 && !gameState.unlockedIslands.includes(nextIsland)) {
        gameState.unlockedIslands.push(nextIsland);
        playSound('levelup');
    }

    saveProgress();

    // Switch to End Screen
    gsap.to('#gameScreen', { opacity: 0, duration: 0.3, onComplete: () => {
        document.getElementById('gameScreen').classList.add('hidden');
        const endScreen = document.getElementById('endScreen');
        if (endScreen) {
            endScreen.classList.remove('hidden');
            endScreen.style.opacity = 0;
            gsap.to('#endScreen', { opacity: 1, duration: 0.3 });
        }

        // Random daily mission
        const dailyMissionText = document.getElementById('dailyMissionText');
        if (dailyMissionText) {
            const randIdx = Math.floor(Math.random() * DAILY_MISSIONS.length);
            dailyMissionText.innerText = DAILY_MISSIONS[randIdx];
        }

        const endMessage = document.getElementById('endMessage');
        if (endMessage) {
            endMessage.innerText = `${gameState.activeIsland}. Adayı tamamlayarak harika bir iş çıkardın!`;
        }
    }});
}

// Akıllı İpucu logic
function triggerHint() {
    playSound('click');
    const data = gameState.currentQuestionsPool[gameState.activeQuestionIndex];
    const hintBox = document.getElementById('hintBox');
    if (hintBox) {
        hintBox.innerHTML = `💡 <b>Dedektif Piri:</b> ${data.hint}`;
        hintBox.style.display = 'block';
    }
    animateMascot('think');
}

// Show Meaning & Sentence
function showMeaningAndSentence() {
    playSound('click');
    const data = gameState.currentQuestionsPool[gameState.activeQuestionIndex];
    const box = document.getElementById('meaningBox');
    if (box) {
        box.innerHTML = `
            <div style="margin-bottom:6px;"><b>📖 Anlamı:</b> ${data.meaning}</div>
            ${data.scenario ? `<div><b>🌟 Cümle İçi:</b> "${data.scenario}"</div>` : ''}
        `;
        box.style.display = 'block';
        gsap.fromTo('#meaningBox', { scale: 0.95, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(1.5)" });
    }
    speakText(`Anlamı: ${data.meaning}. Cümle içinde kullanımı: ${data.scenario}`);
}

// Speak Question depending on layout
function speakQuestion(data) {
    const emojiPrompts = [
        "Hadi, bu emojileri çöz bakalım!",
        "Sence bu emojiler ne anlatıyor?",
        "Resimleri birleştir ve atasözünü bul!",
        "Bakalım bu resimli bilmeceyi kim çözecek?",
        "Gelsin yeni emojiler!"
    ];
    const scenarioPrompts = [
        "İşte yeni durum!",
        "Bu senaryoyu dinle!",
        "Buradaki durumu anla ve atasözünü bul!",
        "Bakalım bu olaya hangi söz uyar?",
        "Şimdi bu durumu incele!"
    ];
    const sortPrompts = [
        "Bu söz atasözü mü, yoksa deyim mi?",
        "Sence bu hangisi?",
        "Bunu uygun sandığa sürükle!",
        "Bakalım bunu doğru sandığa atabilecek misin?",
        "Yeni kart geldi!"
    ];
    const fillPrompts = [
        "Boşluğu doldur!",
        "Buraya hangi kelime gelmeli?",
        "Köprüyü tamamlamak için eksik kelimeyi bul!",
        "Boşluğa gelecek sözcüğü yerleştir!",
        "Gelsin yeni boşluk doldurma!"
    ];

    function getRandomPrompt(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    if (gameState.activeIsland === 1) {
        speakText(getRandomPrompt(emojiPrompts));
    } else if (gameState.activeIsland === 2) {
        speakText(getRandomPrompt(scenarioPrompts) + " " + (data.scenario || data.meaning));
    } else if (gameState.activeIsland === 3) {
        speakText(getRandomPrompt(sortPrompts) + " " + data.text);
    } else if (gameState.activeIsland === 4) {
        speakText(getRandomPrompt(fillPrompts) + " " + data.fill.replace("___", "boşluk"));
    } else if (gameState.activeIsland === 5) {
        const qEmoji = document.getElementById('qEmoji');
        const isEmojiVisible = qEmoji && !qEmoji.classList.contains('hidden');
        const qText = document.getElementById('qText');
        
        if (isEmojiVisible) {
            speakText(getRandomPrompt(emojiPrompts));
        } else if (data.fill && qText && qText.innerText.includes("___")) {
            speakText(getRandomPrompt(fillPrompts) + " " + data.fill.replace("___", "boşluk"));
        } else {
            speakText(getRandomPrompt(scenarioPrompts) + " " + (data.scenario || data.meaning));
        }
    }
}

// Toggle Auto Next Question
function toggleAutoNext() {
    playSound('click');
    autoNextEnabled = !autoNextEnabled;
    const btn = document.getElementById('btnAutoNext');
    if (btn) {
        if (autoNextEnabled) {
            btn.innerHTML = "🤖 Oto-Geçiş: AÇIK";
            btn.style.background = "#55efc4";
        } else {
            btn.innerHTML = "👤 Oto-Geçiş: KAPALI";
            btn.style.background = "#fdcb6e";
        }
    }
}

// Advance to next question (Manual/Auto helper)
function advanceQuestion() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    const btnNext = document.getElementById('btnNextQuestion');
    if (btnNext) btnNext.classList.add('hidden');
    gameState.activeQuestionIndex++;
    if (gameState.activeQuestionIndex < gameState.currentQuestionsPool.length) {
        loadQuestion();
    } else {
        finishIsland();
    }
}

// Render word stones for drag and drop (Island 4 & 5)
function renderWordStones(options, correctOpt) {
    const grid = document.getElementById('optionsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    grid.classList.remove('hidden');

    const container = document.createElement('div');
    container.className = 'word-stones-container';
    container.id = 'wordStones';
    grid.appendChild(container);

    options.forEach(optText => {
        const stone = document.createElement('div');
        stone.className = 'word-stone';
        stone.innerText = optText;
        container.appendChild(stone);

        // Bind Drag & Drop + Click
        makeElementDraggable(stone, correctOpt);
    });
    
    gsap.fromTo('.word-stone', { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.1, duration: 0.3, ease: "back.out(1.5)" });
}

let activeDraggedElement = null;

// Draggable functionality using PointerEvents
function makeElementDraggable(el, correctWord) {
    let isDragging = false;
    let startX, startY;

    el.addEventListener('pointerdown', (e) => {
        playSound('click');
        activeDraggedElement = el;
        isDragging = false;
        startX = e.clientX;
        startY = e.clientY;
        
        el.style.zIndex = '1000';
        const rect = el.getBoundingClientRect();
        const offsetX = e.clientX - rect.left;
        const offsetY = e.clientY - rect.top;

        el.setPointerCapture(e.pointerId);
        
        function onPointerMove(moveEvent) {
            // If moved more than 5px, it is dragging
            if (Math.abs(moveEvent.clientX - startX) > 5 || Math.abs(moveEvent.clientY - startY) > 5) {
                isDragging = true;
            }

            if (!isDragging) return;

            const container = document.querySelector('.app-container');
            const containerRect = container.getBoundingClientRect();
            const x = moveEvent.clientX - containerRect.left - offsetX - 24;
            const y = moveEvent.clientY - containerRect.top - offsetY - 24;
            el.style.position = 'absolute';
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;

            // Check overlap
            const dropZone = document.getElementById('bridgeDropZone');
            if (dropZone) {
                const dzRect = dropZone.getBoundingClientRect();
                const elRect = el.getBoundingClientRect();
                const isOverlapping = !(
                    elRect.right < dzRect.left ||
                    elRect.left > dzRect.right ||
                    elRect.bottom < dzRect.top ||
                    elRect.top > dzRect.bottom
                );
                if (isOverlapping) {
                    dropZone.classList.add('hovered');
                } else {
                    dropZone.classList.remove('hovered');
                }
            }
        }

        function onPointerUp(upEvent) {
            el.releasePointerCapture(upEvent.pointerId);
            el.removeEventListener('pointermove', onPointerMove);
            el.removeEventListener('pointerup', onPointerUp);

            const dropZone = document.getElementById('bridgeDropZone');
            if (isDragging) {
                if (dropZone && dropZone.classList.contains('hovered')) {
                    dropZone.classList.remove('hovered');
                    dropWordIntoZone(el.innerText, correctWord, el);
                } else {
                    // Return to position
                    gsap.to(el, { x: 0, y: 0, position: 'relative', left: 'auto', top: 'auto', duration: 0.3, ease: "power2.out" });
                }
            } else {
                // It was a click! Fly to dropzone
                if (dropZone && gameState.canAnswer) {
                    const dzRect = dropZone.getBoundingClientRect();
                    const elRect = el.getBoundingClientRect();
                    const deltaX = dzRect.left - elRect.left + (dzRect.width/2 - elRect.width/2);
                    const deltaY = dzRect.top - elRect.top + (dzRect.height/2 - elRect.height/2);
                    
                    el.style.position = 'relative';
                    gsap.to(el, {
                        x: deltaX,
                        y: deltaY,
                        duration: 0.4,
                        ease: "power2.out",
                        onComplete: () => {
                            dropWordIntoZone(el.innerText, correctWord, el);
                        }
                    });
                }
            }
            activeDraggedElement = null;
        }

        el.addEventListener('pointermove', onPointerMove);
        el.addEventListener('pointerup', onPointerUp);
    });
}

// Drop logic
function dropWordIntoZone(word, correctWord, el) {
    if (!gameState.canAnswer) return;
    gameState.canAnswer = false;

    const dropZone = document.getElementById('bridgeDropZone');
    if (dropZone) {
        dropZone.innerText = word;
        dropZone.classList.add('filled');
    }
    
    // Hide the word stones
    gsap.to('#wordStones', { opacity: 0, duration: 0.2, onComplete: () => {
        const grid = document.getElementById('optionsGrid');
        if (grid) grid.classList.add('hidden');
    }});

    const isCorrect = word === correctWord;
    handleFeedback(isCorrect, dropZone);
}

// --- SHOP INTERACT ---
function handleShopAction(key) {
    const item = SHOP_DB[key];
    if (!gameState.shop) {
        gameState.shop = { owned: [], equipped: [] };
    }
    
    const owned = gameState.shop.owned.includes(key);
    const equipped = gameState.shop.equipped.includes(key);
    
    if (equipped) {
        playSound('click');
        gameState.shop.equipped = gameState.shop.equipped.filter(x => x !== key);
        saveProgress();
        applyEquippedAccessories();
        renderShopGrid();
    } else if (owned) {
        playSound('click');
        gameState.shop.equipped.push(key);
        saveProgress();
        applyEquippedAccessories();
        renderShopGrid();
    } else {
        if (gameState.score >= item.price) {
            playSound('levelup');
            gameState.score -= item.price;
            gameState.shop.owned.push(key);
            gameState.shop.equipped.push(key);
            saveProgress();
            
            const shopPoints = document.getElementById('shopPoints');
            const scoreVal = document.getElementById('scoreVal');
            if (shopPoints) shopPoints.innerText = gameState.score;
            if (scoreVal) scoreVal.innerText = gameState.score;
            
            confetti({
                particleCount: 30,
                spread: 40,
                origin: { y: 0.7 }
            });
            
            applyEquippedAccessories();
            renderShopGrid();
        } else {
            playSound('wrong');
            alert("Yetersiz Puan! Daha fazla atasözü ve deyim çözerek puan biriktirebilirsin.");
        }
    }
}

function applyEquippedAccessories() {
    const equipped = (gameState.shop && gameState.shop.equipped) || [];
    const targets = ['piri-mascot', 'piri-shop-preview'];
    
    targets.forEach(targetId => {
        const root = document.getElementById(targetId);
        if (!root) return;
        
        const hat1 = root.querySelector('#acc-hat');
        const hat2 = root.querySelector('#acc-hat-band');
        const glasses = root.querySelector('#acc-glasses');
        const scarf = root.querySelector('#acc-scarf');
        const glass = root.querySelector('#acc-glass');
        
        if (hat1) hat1.style.display = equipped.includes('hat') ? 'block' : 'none';
        if (hat2) hat2.style.display = equipped.includes('hat') ? 'block' : 'none';
        if (glasses) glasses.style.display = equipped.includes('glasses') ? 'block' : 'none';
        if (scarf) scarf.style.display = equipped.includes('scarf') ? 'block' : 'none';
        if (glass) glass.style.display = equipped.includes('glass') ? 'block' : 'none';
    });
}

function unlockBadge(key) {
    if (!gameState.badges) {
        gameState.badges = { speedy:false, flawless:false, monster:false, combo:false, wise:false, streak:false };
    }
    if (!gameState.badges[key]) {
        gameState.badges[key] = true;
        saveProgress();
        showBadgeUnlockPopup(key);
    }
}

// --- ARCADE MODE (Kelime Avı) ---
let arcadeActive = false;
let arcadeScore = 0;
let arcadeTime = 30;
let arcadeCurrentQuestion = null;
let arcadeCorrectWord = '';
let arcadeTimerInterval = null;
let arcadeSpawnInterval = null;

// Matter.js objects
let physicsEngine = null;
let physicsBalloons = []; // Array of { body, element }

function cleanupPhysics() {
    if (physicsEngine) {
        Matter.World.clear(physicsEngine.world);
        Matter.Engine.clear(physicsEngine);
        physicsEngine = null;
    }
    physicsBalloons = [];
}

function openArcade() {
    playSound('click');
    const screen = document.getElementById('arcadeScreen');
    if (!screen) return;
    screen.classList.add('active');
    
    const startOverlay = document.getElementById('arcadeStartOverlay');
    const gameOverOverlay = document.getElementById('arcadeGameOverOverlay');
    if (startOverlay) startOverlay.style.display = 'flex';
    if (gameOverOverlay) gameOverOverlay.style.display = 'none';
}

function closeArcade() {
    playSound('click');
    endArcadeGame(false);
    const screen = document.getElementById('arcadeScreen');
    if (!screen) return;
    screen.classList.remove('active');
    updateStatsUI();
}

function startArcadeGame() {
    playSound('levelup');
    clearInterval(arcadeTimerInterval);
    clearInterval(arcadeSpawnInterval);
    
    // Clean any prior physics
    cleanupPhysics();

    arcadeActive = true;
    arcadeScore = 0;
    arcadeTime = 30;
    
    const arcScoreVal = document.getElementById('arcadeScoreVal');
    const arcTimeVal = document.getElementById('arcadeTimeVal');
    const startOverlay = document.getElementById('arcadeStartOverlay');
    const gameOverOverlay = document.getElementById('arcadeGameOverOverlay');
    
    if (arcScoreVal) arcScoreVal.innerText = '0';
    if (arcTimeVal) arcTimeVal.innerText = '30';
    if (startOverlay) startOverlay.style.display = 'none';
    if (gameOverOverlay) gameOverOverlay.style.display = 'none';
    
    loadArcadeQuestion();
    
    // Setup Matter.js World
    const playfield = document.getElementById('arcadePlayfield');
    const playfieldWidth = playfield.clientWidth || 500;
    const playfieldHeight = playfield.clientHeight || 300;

    physicsEngine = Matter.Engine.create();
    physicsEngine.gravity.y = 0.08; // Gentle downward gravity

    // Walls to keep balloons inside playfield horizontally
    const wallThick = 60;
    const leftWall = Matter.Bodies.rectangle(
        -wallThick / 2,
        playfieldHeight / 2,
        wallThick,
        playfieldHeight * 2,
        { isStatic: true, friction: 0.1 }
    );
    const rightWall = Matter.Bodies.rectangle(
        playfieldWidth + wallThick / 2,
        playfieldHeight / 2,
        wallThick,
        playfieldHeight * 2,
        { isStatic: true, friction: 0.1 }
    );

    Matter.Composite.add(physicsEngine.world, [leftWall, rightWall]);

    physicsBalloons = [];

    // Custom animation tick loop to sync DOM position with Physics Engine coordinates
    function updatePhysics() {
        if (!arcadeActive || !physicsEngine) return;

        Matter.Engine.update(physicsEngine, 16.666); // Update engine world state

        // Iterate backwards since we might remove elements
        for (let i = physicsBalloons.length - 1; i >= 0; i--) {
            const item = physicsBalloons[i];
            const { body, element } = item;

            // Check if balloon fell past the screen bottom + buffer
            if (body.position.y > playfieldHeight + 80) {
                Matter.Composite.remove(physicsEngine.world, body);
                element.remove();
                physicsBalloons.splice(i, 1);
                continue;
            }

            // Sync HTML element styles with Matter.js physical body
            // Balloon element is 95px wide, 110px tall. Offset center accordingly
            element.style.left = `${body.position.x - 47.5}px`;
            element.style.top = `${body.position.y - 55}px`;
            element.style.transform = `rotate(${body.angle}rad)`;
        }

        requestAnimationFrame(updatePhysics);
    }
    requestAnimationFrame(updatePhysics);
    
    arcadeTimerInterval = setInterval(() => {
        arcadeTime--;
        if (arcTimeVal) arcTimeVal.innerText = arcadeTime;
        if (arcadeTime <= 0) {
            endArcadeGame(true);
        }
    }, 1000);
    
    arcadeSpawnInterval = setInterval(() => {
        if (!arcadeActive) return;
        const coin = Math.random();
        const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
        
        let label = '';
        let isCorrect = false;
        
        if (coin < 0.4) {
            label = arcadeCorrectWord;
            isCorrect = true;
        } else {
            const randomItem = allItems.filter(x => x.fillOpt).sort(() => 0.5 - Math.random())[0];
            label = randomItem.fillOpt[Math.floor(Math.random() * randomItem.fillOpt.length)];
            if (label === arcadeCorrectWord) label = 'TOPRAK'; // Safe fallback
        }
        
        spawnBalloon(label, isCorrect);
    }, 1200);
}

function loadArcadeQuestion() {
    const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
    const fillable = allItems.filter(x => x.fill);
    
    const pick = fillable[Math.floor(Math.random() * fillable.length)];
    arcadeCurrentQuestion = pick;
    arcadeCorrectWord = pick.fillOpt[0];
    
    const arcQText = document.getElementById('arcadeQuestionText');
    if (arcQText) arcQText.innerText = pick.fill;
}

function spawnBalloon(word, isCorrect) {
    if (!arcadeActive || !physicsEngine) return;
    const playfield = document.getElementById('arcadePlayfield');
    if (!playfield) return;
    const balloon = document.createElement('div');
    balloon.className = 'arcade-balloon';
    balloon.innerText = word;
    
    const colors = ['#ff7675', '#74b9ff', '#a1c4fd', '#ffeaa7', '#00b894', '#9b59b6'];
    const chosenBg = colors[Math.floor(Math.random() * colors.length)];
    balloon.style.background = chosenBg;
    
    if (chosenBg === '#ffeaa7' || chosenBg === '#a1c4fd') {
        balloon.style.color = '#2c3e50';
    } else {
        balloon.style.color = 'white';
    }
    
    balloon.style.position = 'absolute';
    
    const w = playfield.clientWidth || 500;
    const x = 40 + Math.random() * (w - 80);
    const y = -50;
    
    // Create Matter.js circle body for physics (radius ~ 45px matches balloon size)
    const body = Matter.Bodies.circle(x, y, 45, {
        restitution: 0.6, // Bounciness so balloons deflect
        friction: 0.05,
        frictionAir: 0.012 // Air resistance drift
    });
    
    // Set a slight initial downward/drift velocity
    Matter.Body.setVelocity(body, {
        x: (Math.random() - 0.5) * 1.5,
        y: 1.0 + Math.random() * 1.0
    });
    
    // Add random slight rotational spin
    Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.1);
    
    Matter.Composite.add(physicsEngine.world, body);
    playfield.appendChild(balloon);
    
    physicsBalloons.push({ body, element: balloon });
    
    let balloonPopped = false;
    function popBalloon(e) {
        e.stopPropagation();
        if (balloonPopped || !arcadeActive) return;
        balloonPopped = true;
        
        // Remove from physical world immediately
        if (physicsEngine) {
            Matter.Composite.remove(physicsEngine.world, body);
        }
        // Remove from local array tracker
        physicsBalloons = physicsBalloons.filter(item => item.body !== body);
        
        playSound(isCorrect ? 'correct' : 'wrong');
        
        gsap.to(balloon, {
            scale: 1.4,
            opacity: 0,
            duration: 0.15,
            onComplete: () => {
                balloon.remove();
                if (isCorrect) {
                    arcadeScore += 10;
                    const arcScoreVal = document.getElementById('arcadeScoreVal');
                    if (arcScoreVal) arcScoreVal.innerText = arcadeScore;
                    
                    confetti({
                        particleCount: 15,
                        spread: 30,
                        origin: { y: 0.8 }
                    });
                    
                    loadArcadeQuestion();
                } else {
                    arcadeTime = Math.max(0, arcadeTime - 3);
                    const arcTimeVal = document.getElementById('arcadeTimeVal');
                    if (arcTimeVal) arcTimeVal.innerText = arcadeTime;
                }
            }
        });
    }
    balloon.onpointerdown = popBalloon;
    balloon.onclick = popBalloon;
}

function endArcadeGame(showOverScreen) {
    arcadeActive = false;
    clearInterval(arcadeTimerInterval);
    clearInterval(arcadeSpawnInterval);
    
    const playfield = document.getElementById('arcadePlayfield');
    if (playfield) {
        playfield.querySelectorAll('.arcade-balloon').forEach(b => b.remove());
    }
    
    cleanupPhysics();
    
    if (showOverScreen) {
        playSound('levelup');
        
        const pointsRewarded = Math.floor(arcadeScore * 0.5);
        gameState.score += pointsRewarded;
        if (arcadeScore > (gameState.arcadeHighscore || 0)) {
            gameState.arcadeHighscore = arcadeScore;
        }
        saveProgress();
        
        const goScore = document.getElementById('goScore');
        const goPoints = document.getElementById('goPoints');
        const gameOverOverlay = document.getElementById('arcadeGameOverOverlay');
        
        if (goScore) goScore.innerText = arcadeScore;
        if (goPoints) goPoints.innerText = pointsRewarded;
        if (gameOverOverlay) gameOverOverlay.style.display = 'flex';
    }
}

// --- INITIALIZE GAME ---
window.addEventListener('DOMContentLoaded', () => {
    loadProgress();
    checkLoginStreak();
    updateStatsUI();
    applyEquippedAccessories();
    animateMascot('idle');
});
