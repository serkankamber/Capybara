// --- UI & ANIMATION ENGINE ---

let currentCanvasBg = 'orman';
let activeLetterFilter = '';

// Mascot animations via GSAP
function animateMascot(state) {
    gsap.killTweensOf('#piri-body');
    gsap.killTweensOf('#piri-wing-l');
    gsap.killTweensOf('#piri-wing-r');
    gsap.killTweensOf('#piri-eye-l');
    gsap.killTweensOf('#piri-eye-r');

    // Reset
    gsap.set('#piri-body', { y: 0, rotation: 0 });
    gsap.set('#piri-wing-l', { rotation: 0 });
    gsap.set('#piri-wing-r', { rotation: 0 });
    gsap.set(['#piri-pupil-l', '#piri-pupil-r'], { x: 0, y: 0 });
    gsap.set(['#piri-blush-l', '#piri-blush-r'], { scale: 1 });

    if (state === 'idle') {
        gsap.to('#piri-body', { y: 6, yoyo: true, repeat: -1, duration: 1.5, ease: "sine.inOut" });
        gsap.to('#piri-wing-l', { rotation: 5, transformOrigin: "right center", yoyo: true, repeat: -1, duration: 1.5 });
        gsap.to('#piri-wing-r', { rotation: -5, transformOrigin: "left center", yoyo: true, repeat: -1, duration: 1.5 });
    } else if (state === 'happy') {
        gsap.to('#piri-body', { y: -30, yoyo: true, repeat: 3, duration: 0.25, ease: "sine.out" });
        gsap.to('#piri-wing-l', { rotation: 35, transformOrigin: "right center", yoyo: true, repeat: 6, duration: 0.12 });
        gsap.to('#piri-wing-r', { rotation: -35, transformOrigin: "left center", yoyo: true, repeat: 6, duration: 0.12 });
        gsap.to(['#piri-blush-l', '#piri-blush-r'], { scale: 1.6, duration: 0.3 });
    } else if (state === 'sad') {
        gsap.to('#piri-body', { rotation: 12, transformOrigin: "center center", duration: 0.5 });
        gsap.to('#piri-wing-l', { rotation: -15, transformOrigin: "right center", duration: 0.4 });
        gsap.to('#piri-wing-r', { rotation: 15, transformOrigin: "left center", duration: 0.4 });
        gsap.to(['#piri-pupil-l', '#piri-pupil-r'], { y: 3, duration: 0.4 });
    } else if (state === 'think') {
        gsap.to('#piri-body', { rotation: -6, yoyo: true, repeat: 1, duration: 0.6 });
        gsap.to(['#piri-pupil-l', '#piri-pupil-r'], { x: -2, y: -2, duration: 0.4 });
    }
}

// Fullscreen Mode Toggle
function toggleFullscreen() {
    playSound('click');
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.error("Fullscreen error:", err);
        });
    } else {
        document.exitFullscreen();
    }
}

// --- STICKER ALBUM MODAL LOGIC ---
function openAlbum() {
    playSound('click');
    document.getElementById('albumOverlay').classList.add('active');
    populateAlbum();
}

function closeAlbum() {
    playSound('click');
    document.getElementById('albumOverlay').classList.remove('active');
    document.getElementById('detailPopup').style.display = 'none';
}

// Switch Tab in Album
function switchAlbumTab(tab) {
    playSound('click');
    gameState.albumTab = tab;
    document.getElementById('tabProverbs').classList.toggle('active', tab === 'proverbs');
    document.getElementById('tabIdioms').classList.toggle('active', tab === 'idioms');
    document.getElementById('tabCanvas').classList.toggle('active', tab === 'canvas');
    document.getElementById('tabDict').classList.toggle('active', tab === 'dict');

    const grid = document.getElementById('albumGrid');
    const canvasContainer = document.getElementById('canvasAreaContainer');
    const dictContainer = document.getElementById('dictAreaContainer');

    if (tab === 'canvas') {
        grid.classList.add('hidden');
        canvasContainer.classList.remove('hidden');
        dictContainer.classList.add('hidden');
        populateStickersTray();
        loadCanvasScene();
    } else if (tab === 'dict') {
        grid.classList.add('hidden');
        canvasContainer.classList.add('hidden');
        dictContainer.classList.remove('hidden');
        initDictionary();
    } else {
        grid.classList.remove('hidden');
        canvasContainer.classList.add('hidden');
        dictContainer.classList.add('hidden');
        populateAlbum();
    }
}

function populateAlbum() {
    const grid = document.getElementById('albumGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const list = gameState.albumTab === 'proverbs' ? DATABASE.proverbs : DATABASE.idioms;
    
    // Count unlocked
    const proverbsUnlocked = DATABASE.proverbs.filter(x => gameState.unlockedItems.includes(x.id)).length;
    const idiomsUnlocked = DATABASE.idioms.filter(x => gameState.unlockedItems.includes(x.id)).length;

    document.getElementById('unlockedProverbsCount').innerText = proverbsUnlocked;
    document.getElementById('unlockedIdiomsCount').innerText = idiomsUnlocked;

    list.forEach(item => {
        const card = document.createElement('div');
        const isUnlocked = gameState.unlockedItems.includes(item.id);
        
        card.className = `sticker-card ${isUnlocked ? 'unlocked' : 'locked'}`;
        
        if (isUnlocked) {
            card.innerHTML = `
                <div class="sticker-icon">${item.emojis ? item.emojis.split(' ')[0] : '🎯'}</div>
                <div class="sticker-title">${item.text}</div>
            `;
            card.onclick = (e) => showItemDetails(item, e);
        } else {
            card.innerHTML = `
                <div class="sticker-icon">🔒</div>
                <div class="sticker-title">Soru Çözerek Aç</div>
            `;
        }
        grid.appendChild(card);
    });
}

function showItemDetails(item, event) {
    event.stopPropagation();
    playSound('click');
    
    const popup = document.getElementById('detailPopup');
    document.getElementById('popupTitle').innerText = item.text;
    document.getElementById('popupMeaning').innerText = `Anlamı: ${item.meaning}`;
    document.getElementById('popupStory').innerText = item.scenario ? `Örnek: ${item.scenario}` : '';

    // Position popup near the card
    const rect = event.currentTarget.getBoundingClientRect();
    popup.style.display = 'block';
    popup.style.top = `${rect.top + window.scrollY - 120}px`;
    popup.style.left = `${rect.left + window.scrollX - 70}px`;

    // Hide when clicking outside
    document.addEventListener('click', function closePopup() {
        popup.style.display = 'none';
        document.removeEventListener('click', closePopup);
    });
}

// Populate the tray of earned stickers
function populateStickersTray() {
    const tray = document.getElementById('stickersTray');
    if (!tray) return;
    tray.innerHTML = '';
    const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
    const unlocked = allItems.filter(x => gameState.unlockedItems.includes(x.id));
    if (unlocked.length === 0) {
        tray.innerHTML = '<div style="font-size:12px; color:#7f8c8d; font-weight:600; padding:10px; width:100%; text-align:center;">Henüz hiç sticker kazanmadın! Soru çözerek kazanabilirsin.</div>';
    } else {
        unlocked.forEach(item => {
            const btn = document.createElement('div');
            btn.className = 'sticker-card unlocked';
            btn.style.width = '70px';
            btn.style.height = '70px';
            btn.style.flexShrink = '0';
            btn.style.cursor = 'pointer';
            
            const emoji = item.emojis ? item.emojis.split(' ')[0] : '🎯';
            btn.innerHTML = `
                <div style="font-size: 22px;">${emoji}</div>
                <div style="font-size: 9px; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; width:100%;">${item.text}</div>
            `;
            btn.onclick = () => spawnStickerOnCanvas(item);
            tray.appendChild(btn);
        });
    }
}

// Spawn sticker on canvas
function spawnStickerOnCanvas(item) {
    playSound('click');
    const canvas = document.getElementById('stickerCanvas');
    const sticker = document.createElement('div');
    sticker.className = 'placed-sticker';
    sticker.style.left = '50px';
    sticker.style.top = '50px';
    
    const emoji = item.emojis ? item.emojis.split(' ')[0] : '🎯';
    sticker.innerHTML = `
        <div class="sticker-emoji">${emoji}</div>
        <div class="sticker-label">${item.text}</div>
        <div class="sticker-delete" onclick="event.stopPropagation(); deleteSticker(this)">❌</div>
    `;
    
    canvas.appendChild(sticker);
    makeStickerDraggable(sticker);
    
    // Pop animation
    gsap.fromTo(sticker, { scale: 0 }, { scale: 1, duration: 0.3, ease: "back.out(1.5)" });
}

// Draggable sticker with pointer events
function makeStickerDraggable(el) {
    el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const canvas = document.getElementById('stickerCanvas');
        const canvasRect = canvas.getBoundingClientRect();
        
        const rect = el.getBoundingClientRect();
        const offsetX = e.clientX - rect.left;
        const offsetY = e.clientY - rect.top;
        
        el.setPointerCapture(e.pointerId);
        
        function onPointerMove(moveEvent) {
            const x = moveEvent.clientX - canvasRect.left - offsetX;
            const y = moveEvent.clientY - canvasRect.top - offsetY;
            
            const maxX = canvasRect.width - rect.width;
            const maxY = canvasRect.height - rect.height;
            
            el.style.left = `${Math.max(0, Math.min(x, maxX))}px`;
            el.style.top = `${Math.max(0, Math.min(y, maxY))}px`;
        }
        
        function onPointerUp(upEvent) {
            el.releasePointerCapture(upEvent.pointerId);
            el.removeEventListener('pointermove', onPointerMove);
            el.removeEventListener('pointerup', onPointerUp);
        }
        
        el.addEventListener('pointermove', onPointerMove);
        el.addEventListener('pointerup', onPointerUp);
    });
}

// Delete sticker from canvas
function deleteSticker(btn) {
    playSound('click');
    const sticker = btn.parentElement;
    gsap.to(sticker, { scale: 0, duration: 0.2, onComplete: () => {
        sticker.remove();
    }});
}

// Change background of canvas
function changeCanvasBg(bg) {
    playSound('click');
    currentCanvasBg = bg;
    const canvas = document.getElementById('stickerCanvas');
    if (bg === 'orman') {
        canvas.style.background = 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)';
    } else if (bg === 'gokyuzu') {
        canvas.style.background = 'linear-gradient(180deg, #74b9ff 0%, #a1c4fd 100%)';
    } else if (bg === 'kale') {
        canvas.style.background = 'linear-gradient(135deg, #2c3e50 0%, #bdc3c7 100%)';
    }
}

// Save Canvas state to LocalStorage
function saveCanvasScene() {
    playSound('correct');
    const canvas = document.getElementById('stickerCanvas');
    const stickers = [];
    canvas.querySelectorAll('.placed-sticker').forEach(sticker => {
        stickers.push({
            text: sticker.querySelector('.sticker-label').innerText,
            emoji: sticker.querySelector('.sticker-emoji').innerText,
            left: sticker.style.left,
            top: sticker.style.top
        });
    });
    
    const canvasState = {
        bg: currentCanvasBg,
        stickers: stickers
    };
    
    localStorage.setItem('kelime_gezgini_canvas_save', JSON.stringify(canvasState));
    
    confetti({
        particleCount: 30,
        spread: 40,
        origin: { y: 0.7 }
    });
}

// Load Canvas state from LocalStorage
function loadCanvasScene() {
    const canvas = document.getElementById('stickerCanvas');
    if (!canvas) return;
    canvas.innerHTML = '';
    const saved = localStorage.getItem('kelime_gezgini_canvas_save');
    if (saved) {
        try {
            const state = JSON.parse(saved);
            changeCanvasBg(state.bg);
            state.stickers.forEach(data => {
                const sticker = document.createElement('div');
                sticker.className = 'placed-sticker';
                sticker.style.left = data.left;
                sticker.style.top = data.top;
                sticker.innerHTML = `
                    <div class="sticker-emoji">${data.emoji}</div>
                    <div class="sticker-label">${data.text}</div>
                    <div class="sticker-delete" onclick="event.stopPropagation(); deleteSticker(this)">❌</div>
                `;
                canvas.appendChild(sticker);
                makeStickerDraggable(sticker);
            });
        } catch (e) {
            console.error("Error loading canvas scene", e);
        }
    }
}

// --- BADGE ROOM FUNCTIONS ---
function openBadges() {
    playSound('click');
    document.getElementById('badgesOverlay').classList.add('active');
    document.getElementById('streakDays').innerText = gameState.loginStreak || 1;
    renderBadgesGrid();
}

function closeBadges() {
    playSound('click');
    document.getElementById('badgesOverlay').classList.remove('active');
}

function renderBadgesGrid() {
    const grid = document.getElementById('badgesGrid');
    if (!grid) return;
    grid.innerHTML = '';
    
    Object.keys(BADGES_DB).forEach(key => {
        const unlocked = gameState.badges && gameState.badges[key];
        const badgeData = BADGES_DB[key];
        
        const card = document.createElement('div');
        card.style.background = unlocked ? 'radial-gradient(circle, #fffbe0 0%, #fff 100%)' : '#f5f6fa';
        card.style.border = unlocked ? '3px solid #fbc531' : '3px solid #dcdde1';
        card.style.borderRadius = '16px';
        card.style.padding = '12px';
        card.style.textAlign = 'center';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.alignItems = 'center';
        card.style.justifyContent = 'center';
        card.style.boxShadow = unlocked ? '0 5px 15px rgba(251, 197, 49, 0.2)' : 'none';
        card.style.opacity = unlocked ? '1' : '0.6';
        card.style.transition = 'all 0.3s';
        
        const emoji = badgeData.title.split(' ')[0];
        const title = badgeData.title.replace(emoji + ' ', '');
        
        card.innerHTML = `
            <div style="font-size:36px; filter:${unlocked ? 'none' : 'grayscale(100%)'};${unlocked ? 'animation: bounceIn 0.8s' : ''}">${unlocked ? emoji : '🔒'}</div>
            <div style="font-size:13px; font-weight:800; margin:6px 0 2px 0; color:${unlocked ? '#e1b12c' : '#7f8c8d'}">${title}</div>
            <div style="font-size:9px; font-weight:600; color:#57606f; line-height:1.2;">${badgeData.desc}</div>
        `;
        grid.appendChild(card);
    });
}

function showBadgeUnlockPopup(key) {
    const badgeNames = {
        speedy: "⚡ Hızlı Hafiye",
        flawless: "🛡️ Hatasız Gezgin",
        monster: "🦖 Sözlük Canavarı",
        combo: "🔥 Süper Seri",
        wise: "🧙‍♂️ Bilge Gezgin",
        streak: "📅 İstikrar Abidesi"
    };
    
    playSound('levelup');
    
    const alertBox = document.createElement('div');
    alertBox.style.position = 'fixed';
    alertBox.style.top = '25px';
    alertBox.style.left = '50%';
    alertBox.style.transform = 'translateX(-50%) scale(0.8)';
    alertBox.style.background = '#ffeaa7';
    alertBox.style.border = '4px solid #fdcb6e';
    alertBox.style.borderRadius = '20px';
    alertBox.style.padding = '15px 30px';
    alertBox.style.zIndex = '999999';
    alertBox.style.fontWeight = '800';
    alertBox.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)';
    alertBox.style.textAlign = 'center';
    alertBox.style.opacity = '0';
    
    alertBox.innerHTML = `
        <div style="font-size:20px; color:#b7791f; margin-bottom:5px;">🏆 BAŞARI KİLİDİ AÇILDI!</div>
        <div style="font-size:16px; color:#2d3436;">${badgeNames[key]} rozetini kazandın!</div>
    `;
    
    document.body.appendChild(alertBox);
    
    gsap.to(alertBox, {
        opacity: 1,
        scale: 1,
        y: 20,
        duration: 0.5,
        ease: "back.out(1.5)",
        onComplete: () => {
            confetti({
                particleCount: 50,
                spread: 60,
                origin: { y: 0.2 }
            });
            
            setTimeout(() => {
                gsap.to(alertBox, {
                    opacity: 0,
                    scale: 0.8,
                    y: 0,
                    duration: 0.4,
                    onComplete: () => alertBox.remove()
                });
            }, 3500);
        }
    });
}

// --- MASCOT SHOP & COSMETICS ---
function openShop() {
    playSound('click');
    document.getElementById('shopOverlay').classList.add('active');
    document.getElementById('shopPoints').innerText = gameState.score;
    
    // Clone Piri inner elements into Preview SVG
    const originalMascot = document.getElementById('piri-mascot');
    const previewMascot = document.getElementById('piri-shop-preview');
    if (originalMascot && previewMascot) {
        previewMascot.innerHTML = originalMascot.innerHTML;
    }
    
    applyEquippedAccessories();
    renderShopGrid();
}

function closeShop() {
    playSound('click');
    document.getElementById('shopOverlay').classList.remove('active');
}

function renderShopGrid() {
    const grid = document.getElementById('shopGrid');
    if (!grid) return;
    grid.innerHTML = '';
    
    Object.keys(SHOP_DB).forEach(key => {
        const item = SHOP_DB[key];
        const owned = gameState.shop && gameState.shop.owned.includes(key);
        const equipped = gameState.shop && gameState.shop.equipped.includes(key);
        
        const card = document.createElement('div');
        card.style.background = '#fff';
        card.style.border = equipped ? '3px solid #ff7675' : (owned ? '3px solid #74b9ff' : '3px solid #dcdde1');
        card.style.borderRadius = '16px';
        card.style.padding = '12px';
        card.style.textAlign = 'center';
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.alignItems = 'center';
        card.style.justifyContent = 'center';
        card.style.transition = 'all 0.2s';
        
        let actionBtnText = "";
        let actionBtnBg = "";
        
        if (equipped) {
            actionBtnText = "Çıkar";
            actionBtnBg = "#ff7675";
        } else if (owned) {
            actionBtnText = "Giy";
            actionBtnBg = "#74b9ff";
        } else {
            actionBtnText = `⭐ ${item.price}`;
            actionBtnBg = "#2ecc71";
        }
        
        card.innerHTML = `
            <div style="font-size:36px; margin-bottom:5px;">${item.emoji}</div>
            <div style="font-size:12px; font-weight:800; color:#2d3436; margin-bottom:6px;">${item.title}</div>
            <button class="btn-playful" onclick="handleShopAction('${key}')" style="padding: 6px 12px; font-size:12px; background:${actionBtnBg}; width:100%; box-shadow:0 3px 0 rgba(0,0,0,0.15); color:white; font-weight:800;">${actionBtnText}</button>
        `;
        
        grid.appendChild(card);
    });
}

// --- DICTIONARY TAB LOGIC ---
function initDictionary() {
    const letters = "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ".split("");
    const container = document.getElementById('dictAlphabetFilters');
    if (!container) return;
    container.innerHTML = '';
    
    const allBtn = document.createElement('button');
    allBtn.className = 'btn-playful';
    allBtn.innerText = 'Tümü';
    allBtn.style.padding = '4px 8px';
    allBtn.style.fontSize = '11px';
    allBtn.style.background = activeLetterFilter === '' ? 'var(--secondary)' : '#dcdde1';
    allBtn.style.color = activeLetterFilter === '' ? 'white' : 'var(--text-dark)';
    allBtn.style.boxShadow = '0 2px 0 rgba(0,0,0,0.1)';
    allBtn.onclick = () => {
        activeLetterFilter = '';
        initDictionary();
    };
    container.appendChild(allBtn);

    letters.forEach(char => {
        const btn = document.createElement('button');
        btn.className = 'btn-playful';
        btn.innerText = char;
        btn.style.padding = '4px 6px';
        btn.style.fontSize = '10px';
        btn.style.minWidth = '24px';
        btn.style.background = activeLetterFilter === char ? 'var(--secondary)' : '#dcdde1';
        btn.style.color = activeLetterFilter === char ? 'white' : 'var(--text-dark)';
        btn.style.boxShadow = '0 2px 0 rgba(0,0,0,0.1)';
        btn.onclick = () => {
            activeLetterFilter = char;
            initDictionary();
        };
        container.appendChild(btn);
    });

    renderDictionaryList();
}

function renderDictionaryList() {
    const grid = document.getElementById('dictGrid');
    if (!grid) return;
    grid.innerHTML = '';
    
    const allItems = [...DATABASE.proverbs, ...DATABASE.idioms];
    allItems.sort((a, b) => a.text.localeCompare(b.text, 'tr'));
    
    const searchVal = document.getElementById('dictSearchInput').value.toLowerCase();
    
    const filtered = allItems.filter(item => {
        const matchesSearch = item.text.toLowerCase().includes(searchVal) || item.meaning.toLowerCase().includes(searchVal);
        const matchesLetter = activeLetterFilter === '' ? true : item.text.startsWith(activeLetterFilter);
        return matchesSearch && matchesLetter;
    });
    
    if (filtered.length === 0) {
        grid.innerHTML = '<div style="font-size:12px; color:#7f8c8d; font-weight:600; padding:20px; text-align:center; width:100%; grid-column: 1 / -1;">Sonuç bulunamadı.</div>';
        return;
    }
    
    filtered.forEach(item => {
        const card = document.createElement('div');
        card.className = 'sticker-card unlocked';
        card.style.cursor = 'pointer';
        card.style.border = '3px solid var(--secondary)';
        card.style.boxShadow = '0 4px 0 var(--secondary-dark)';
        
        const emoji = item.emojis ? item.emojis.split(' ')[0] : '🎯';
        card.innerHTML = `
            <div style="font-size: 24px;">${emoji}</div>
            <div style="font-size: 9px; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; width:100%;">${item.text}</div>
        `;
        card.onclick = (e) => {
            e.stopPropagation();
            showDictionaryDetail(item, card);
        };
        grid.appendChild(card);
    });
}

function filterDictionary() {
    renderDictionaryList();
}

function showDictionaryDetail(item, element) {
    playSound('click');
    const rect = element.getBoundingClientRect();
    const popup = document.getElementById('detailPopup');
    document.getElementById('popupTitle').innerText = item.text;
    document.getElementById('popupMeaning').innerHTML = `📖 <b>Anlamı:</b> ${item.meaning}`;
    document.getElementById('popupStory').innerHTML = item.scenario ? `🌟 <b>Cümle İçi:</b> "${item.scenario}"` : '';
    
    popup.style.display = 'block';
    popup.style.top = `${rect.top + window.scrollY - 125}px`;
    popup.style.left = `${Math.min(rect.left + window.scrollX - 70, window.innerWidth - 240)}px`;
    
    speakText(`${item.text}. Anlamı: ${item.meaning}. ${item.scenario ? 'Cümle içinde kullanımı: ' + item.scenario : ''}`);
    
    document.addEventListener('click', function closePopup() {
        popup.style.display = 'none';
        document.removeEventListener('click', closePopup);
    });
}

// --- HOW TO PLAY DIALOG LOGIC ---
function openHowToPlay() {
    playSound('click');
    document.getElementById('howToPlayOverlay').classList.add('active');
}

function closeHowToPlay() {
    playSound('click');
    document.getElementById('howToPlayOverlay').classList.remove('active');
}
