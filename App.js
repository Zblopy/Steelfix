let collection = JSON.parse(localStorage.getItem('mySteelbooks')) || [];
let html5QrCode;

// --- NAVIGATION ---
function showSection(sectionId) {
    document.querySelectorAll('section').forEach(s => s.classList.remove('active'));
    document.getElementById(sectionId).classList.add('active');
    if(sectionId === 'stats') updateStats();
}

function toggleModal(show) {
    document.getElementById('modal').style.display = show ? 'block' : 'none';
    if(!show) resetForm();
}

// --- LOGIQUE DU SCANNER OPTIMISÉE ---
async function toggleScanner(show) {
    const modal = document.getElementById('scannerModal');
    if (show) {
        modal.style.display = 'block';
        startScanner();
    } else {
        modal.style.display = 'none';
        if (html5QrCode && html5QrCode.isScanning) {
            await html5QrCode.stop();
            await html5QrCode.clear();
        }
    }
}

function startScanner() {
    // On initialise l'objet scanner sur la div 'reader'
    html5QrCode = new Html5Qrcode("reader");
    
    // Configuration optimisée pour les codes-barres longs (EAN/UPC)
    const config = { 
        fps: 20, // Plus d'images par seconde pour une détection rapide
        qrbox: { width: 280, height: 150 }, // Zone de scan rectangulaire
        aspectRatio: 1.0
    };

    html5QrCode.start(
        { facingMode: "environment" }, // Utilise la caméra arrière
        config,
        onScanSuccess
    ).catch(err => {
        console.error("Erreur caméra : ", err);
        alert("Impossible d'accéder à la caméra. Vérifie les autorisations HTTPS sur Netlify.");
    });
}

function onScanSuccess(decodedText) {
    // 1. Feedback : Vibration (sur mobile Android surtout)
    if (navigator.vibrate) navigator.vibrate(100);
    
    // 2. Debug : On affiche le code lu dans la console
    console.log("Code-barres détecté avec succès : " + decodedText);
    
    // 3. On arrête la caméra immédiatement
    toggleScanner(false);
    
    // 4. On lance la recherche API
    fetchMovieByEAN(decodedText);
}

async function fetchMovieByEAN(ean) {
    console.log("Recherche API pour l'EAN : " + ean);
    
    try {
        // Appel à l'API (HTTPS impératif)
        const res = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${ean}`);
        const data = await res.json();

        if (data.items && data.items.length > 0) {
            const item = data.items[0];
            
            // On pré-remplit le formulaire d'ajout
            toggleModal(true);
            document.getElementById('title').value = item.title;
            
            console.log("Film trouvé : " + item.title);
        } else {
            // Le code a été lu mais n'existe pas dans la base de l'API
            alert("Code lu (" + ean + ") mais non trouvé dans la base de données. Saisie manuelle.");
            toggleModal(true);
        }
    } catch (e) {
        console.error("Erreur API : ", e);
        alert("Erreur réseau. Le code lu est : " + ean);
        toggleModal(true);
    }
}

// --- GESTION DE LA COLLECTION ---

function addSteelbook() {
    const title = document.getElementById('title').value;
    const price = parseFloat(document.getElementById('price').value) || 0;
    const value = parseFloat(document.getElementById('value').value) || 0;
    const imageInput = document.getElementById('image');

    if (!title) return alert("Le titre est requis");

    const reader = new FileReader();
    
    // Fonction de sauvegarde interne
    const saveItem = (imageData) => {
        const item = {
            id: Date.now(),
            title,
            price
