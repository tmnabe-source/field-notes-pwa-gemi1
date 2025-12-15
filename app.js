/* Field Notes PWA v2.9.0 */

// --- State Variables ---
let currentStream = null;
let currentPhotos = []; // { id, blob, sampleId, timestamp, comment }
let sampleCount = 1;
let locationId = null;
let createdStr = null;
let gpsData = { lat: '', lon: '', acc: '' };
let isUnsaved = false;
let currentViewingPhotoIndex = -1; // For Modal

// --- DOM Elements ---
const video = document.getElementById('cameraFeed');
const canvas = document.getElementById('photoCanvas');
const flash = document.getElementById('cameraFlash');
const gallery = document.getElementById('gallery');
const btnShutter = document.getElementById('btnShutter');
const btnNextSample = document.getElementById('btnNextSample');
const btnClear = document.getElementById('btnClearAll');
const btnSave = document.getElementById('btnSave');
const btnNewLoc = document.getElementById('btnNewLocation');
const statusInd = document.getElementById('statusIndicator');
const sampleDisplay = document.getElementById('currentSampleDisplay');
const miniCounter = document.getElementById('miniCounter');

// Inputs
const projectIn = document.getElementById('projectInput');
const noteIn = document.getElementById('noteInput');

// Modal
const modal = document.getElementById('photoModal');
const modalImg = document.getElementById('modalImage');
const modalClose = document.getElementById('btnCloseModal');
const modalComment = document.getElementById('photoComment'); // v2.9.0

// --- Initialization ---
initCamera();
getGPS();
createNewLocation(); // Start with a fresh location

// --- v2.9.0: Accident Prevention ---
// Prevent leaving if unsaved
window.addEventListener('beforeunload', (e) => {
    if (isUnsaved && currentPhotos.length > 0) {
        e.preventDefault();
        e.returnValue = ''; // Standard trigger for browser confirmation dialog
    }
});

// --- Camera Functions ---
async function initCamera() {
    try {
        const constraints = {
            video: {
                facingMode: 'environment',
                width: { ideal: 1920 },
                height: { ideal: 1080 },
                advanced: [{ focusMode: "continuous" }, { zoom: 1.0 }]
            }
        };
        // Attempt macro mode if supported by browser/device
        // Note: Actual macro support varies heavily by device
        
        currentStream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = currentStream;
        
        // Try to apply macro constraints specifically if track allows
        const track = currentStream.getVideoTracks()[0];
        const caps = track.getCapabilities();
        if (caps.focusMode && caps.focusMode.includes('macro')) {
            await track.applyConstraints({ advanced: [{ focusMode: 'macro' }] });
        }

    } catch (err) {
        console.error("Camera Init Error:", err);
        alert("Camera access failed. Please ensure permissions are granted.");
    }
}

// --- GPS ---
function getGPS() {
    document.getElementById('gpsStatus').textContent = "GPS...";
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            gpsData.lat = pos.coords.latitude.toFixed(6);
            gpsData.lon = pos.coords.longitude.toFixed(6);
            gpsData.acc = Math.round(pos.coords.accuracy) + 'm';
            document.getElementById('gpsStatus').textContent = `GPS OK (${gpsData.acc})`;
        },
        (err) => {
            gpsData = { lat: '', lon: '', acc: '' };
            document.getElementById('gpsStatus').textContent = "No GPS";
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

// --- Logic ---
function createNewLocation() {
    // Check for unsaved data handled by user flow, but strictly:
    const now = new Date();
    createdStr = now.getFullYear() +
        ('0'+(now.getMonth()+1)).slice(-2) +
        ('0'+now.getDate()).slice(-2) + '_' +
        ('0'+now.getHours()).slice(-2) +
        ('0'+now.getMinutes()).slice(-2) +
        ('0'+now.getSeconds()).slice(-2);
    
    locationId = 'L' + createdStr.replace('_','');
    
    currentPhotos = [];
    sampleCount = 1;
    updateUI();
    setUnsaved(false); // Clean slate
    
    // Note input focus
    noteIn.value = "";
    projectIn.value = localStorage.getItem('lastProject') || ""; // Remember last project
}

function updateUI() {
    sampleDisplay.textContent = 'S' + ('000' + sampleCount).slice(-3);
    miniCounter.textContent = `Samples: ${sampleCount} • Photos: ${currentPhotos.length}`;
    
    // Gallery
    gallery.innerHTML = '';
    currentPhotos.forEach((p, index) => {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(p.blob);
        img.className = 'thumb';
        img.onclick = () => openModal(index);
        gallery.appendChild(img);
    });

    // Save button state
    btnSave.disabled = (currentPhotos.length === 0 || !noteIn.value);
}

function setUnsaved(state) {
    isUnsaved = state;
    if (state) {
        statusInd.textContent = "Unsaved ✎";
        statusInd.className = "status-unsaved";
    } else {
        statusInd.textContent = "Saved ✓";
        statusInd.className = "status-saved";
    }
}

// --- Actions ---

// Shutter
btnShutter.addEventListener('click', () => {
    if (!video.srcObject) return;
    
    // Visual FX
    flash.style.opacity = 1;
    setTimeout(() => flash.style.opacity = 0, 100);

    // Capture
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
        const sId = 'S' + ('000' + sampleCount).slice(-3);
        const pId = currentPhotos.filter(p => p.sampleId === sId).length + 1;
        
        currentPhotos.push({
            id: `${locationId}-${sId}-${pId}`,
            blob: blob,
            sampleId: sId,
            timestamp: new Date().toISOString(),
            filename: `${locationId}-${sId}-${pId}.jpg`,
            comment: "" // v2.9.0: Init empty comment
        });
        
        setUnsaved(true);
        updateUI();
        
        // Simple Toast
        // (Optional implementation for brevity)
    }, 'image/jpeg', 0.85);
});

// Controls
btnNextSample.addEventListener('click', () => {
    sampleCount++;
    updateUI();
});

btnClear.addEventListener('click', () => {
    if(confirm("Delete all photos in this location?")) {
        currentPhotos = [];
        sampleCount = 1;
        updateUI();
    }
});

btnNewLoc.addEventListener('click', () => {
    if (isUnsaved) {
        if(!confirm("Current location is unsaved! Discard and start new?")) return;
    }
    createNewLocation();
});

noteIn.addEventListener('input', () => {
    btnSave.disabled = (currentPhotos.length === 0 || !noteIn.value);
    if(currentPhotos.length > 0) setUnsaved(true);
});

// --- Modal & Comments (v2.9.0) ---

function openModal(index) {
    currentViewingPhotoIndex = index;
    const p = currentPhotos[index];
    
    modalImg.src = URL.createObjectURL(p.blob);
    modalComment.value = p.comment || ""; // Load existing comment
    
    modal.classList.remove('hidden');
}

// Save comment on input change
modalComment.addEventListener('input', (e) => {
    if (currentViewingPhotoIndex > -1) {
        currentPhotos[currentViewingPhotoIndex].comment = e.target.value;
        setUnsaved(true); // Mark as modified
    }
});

modalClose.addEventListener('click', () => {
    modal.classList.add('hidden');
    modalImg.src = "";
    currentViewingPhotoIndex = -1;
});

// --- File System Save ---

btnSave.addEventListener('click', async () => {
    if (!noteIn.value) { alert("Note is required!"); return; }
    
    try {
        // 1. Pick Directory
        const dirHandle = await window.showDirectoryPicker();
        
        // 2. Create Location Folder
        const folderName = `${createdStr}_${locationId}_${noteIn.value.replace(/[^a-z0-9]/gi, '_')}`;
        const locDir = await dirHandle.getDirectoryHandle(folderName, { create: true });
        
        // 3. Save Photos
        for (const p of currentPhotos) {
            const fileHandle = await locDir.getFileHandle(p.filename, { create: true });
            const writable = await fileHandle.createWritable();
            await writable.write(p.blob);
            await writable.close();
        }
        
        // 4. Create CSV (v2.9.0: Added Comment Column)
        let csvContent = "Sample,Filename,Date,Lat,Lon,Note,Comment\n";
        currentPhotos.forEach(p => {
            const safeComment = `"${(p.comment || '').replace(/"/g, '""')}"`; // CSV escaping
            const row = [
                p.sampleId,
                p.filename,
                p.timestamp,
                gpsData.lat,
                gpsData.lon,
                noteIn.value,
                safeComment
            ].join(",");
            csvContent += row + "\n";
        });
        
        const csvHandle = await locDir.getFileHandle(`${locationId}.csv`, { create: true });
        const csvWritable = await csvHandle.createWritable();
        await csvWritable.write(csvContent);
        await csvWritable.close();
        
        // 5. Create JSON (Meta)
        const meta = {
            project: projectIn.value,
            locationId: locationId,
            note: noteIn.value,
            created: createdStr,
            gps: gpsData,
            photos: currentPhotos.map(p => ({
                filename: p.filename,
                sample: p.sampleId,
                comment: p.comment
            }))
        };
        const jsonHandle = await locDir.getFileHandle(`${locationId}.json`, { create: true });
        const jsonWritable = await jsonHandle.createWritable();
        await jsonWritable.write(JSON.stringify(meta, null, 2));
        await jsonWritable.close();

        // 6. Finish
        alert("Saved successfully!");
        setUnsaved(false);
        localStorage.setItem('lastProject', projectIn.value);
        
        // Update Log
        addToLog(projectIn.value, currentPhotos.length);
        
        // Optional: Auto reset or stay? 
        // Spec says "Close & Save" usually implies done.
        // Let's keep data on screen but marked saved.

    } catch (err) {
        console.error(err);
        alert("Save cancelled or failed.");
    }
});

function addToLog(proj, count) {
    const table = document.getElementById('logTable').querySelector('tbody');
    const row = table.insertRow(0);
    row.insertCell(0).innerText = proj || '-';
    row.insertCell(1).innerText = sampleCount; // Last sample #
    row.insertCell(2).innerText = `${count} photos`;
    
    if (table.rows.length > 20) table.deleteRow(20);
}