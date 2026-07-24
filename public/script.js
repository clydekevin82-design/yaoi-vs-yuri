#!/usr/bin/env node
// DOM Elements
const yaoiBtn = document.getElementById('yaoiBtn');
const yuriBtn = document.getElementById('yuriBtn');
const yaoiCount = document.getElementById('yaoiCount');
const yuriCount = document.getElementById('yuriCount');

// Modal elements (must match index.html snippet below)
const votedModal = document.getElementById('votedModal');
const votedMessage = document.getElementById('votedMessage');
const votedClose = document.getElementById('votedClose');
const clearVoteBtn = document.getElementById('clearVoteBtn');

let fingerprint = null;
let isRequestInFlight = false;

// Simple, stable JS hash (cyrb53) for fingerprinting
function cyrb53(str, seed = 0) {
  let h1 = 0xDEADBEEF ^ seed, h2 = 0x41C6CE57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  // Return hex of combined 64-bit-ish value
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

// Canvas fingerprint helper (best-effort)
function getCanvasFingerprint() {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = "14px 'Arial'";
    ctx.fillStyle = '#f60';
    ctx.fillRect(125,1,62,20);
    ctx.fillStyle = '#069';
    ctx.fillText('yaoi-vs-yuri', 2, 15);
    ctx.fillStyle = 'rgba(102,204,0,0.7)';
    ctx.fillText('yaoi-vs-yuri', 4, 17);
    return canvas.toDataURL();
  } catch (e) {
    return '';
  }
}

// Compute or retrieve fingerprint stored in localStorage
function getFingerprint() {
  const stored = localStorage.getItem('yaoi_fp_v1');
  if (stored) return stored;

  const components = [
    navigator.userAgent || '',
    navigator.language || '',
    navigator.platform || '',
    navigator.hardwareConcurrency ? navigator.hardwareConcurrency.toString() : '',
    navigator.deviceMemory ? navigator.deviceMemory.toString() : '',
    screen.width + 'x' + screen.height + 'x' + screen.colorDepth,
    new Date().getTimezoneOffset().toString(),
    getCanvasFingerprint()
  ];
  const raw = components.join('###');
  const fp = cyrb53(raw, 1469598103934665603);
  localStorage.setItem('yaoi_fp_v1', fp);
  return fp;
}

// UI: modal helpers
function showModal(message) {
  if (!votedModal) return alert(message);
  votedMessage.textContent = message;
  votedModal.style.display = 'block';
}

function hideModal() {
  if (!votedModal) return;
  votedModal.style.display = 'none';
}

// Update counts display
function updateDisplay(data) {
  if (data.yaoi !== undefined) yaoiCount.textContent = Number(data.yaoi).toLocaleString();
  if (data.yuri !== undefined) yuriCount.textContent = Number(data.yuri).toLocaleString();
}

// Load counts from server
async function loadCounts() {
  try {
    const response = await fetch('/api/counts');
    const data = await response.json();
    updateDisplay(data);
  } catch (error) {
    console.error('Error loading counts:', error);
  }
}

// Check server whether this fingerprint already voted
async function checkVoted(fp) {
  try {
    const response = await fetch(`/api/check/${encodeURIComponent(fp)}`);
    if (!response.ok) return { voted: false };
    const data = await response.json();
    return data;
  } catch (e) {
    console.error('Error checking vote:', e);
    return { voted: false };
  }
}

// Handle click (with fingerprint enforcement)
async function handleClick(type, countElement) {
  if (isRequestInFlight) return;
  isRequestInFlight = true;
  yaoiBtn.disabled = true;
  yuriBtn.disabled = true;

  try {
    // Local guard: if we have recorded choice locally, show modal
    const localChoice = localStorage.getItem('yaoi_choice_v1');
    if (localChoice) {
      showModal(`You already voted for ${localChoice.toUpperCase()}.`);
      return;
    }

    // Send to backend with fingerprint
    const res = await fetch(`/api/click/${type}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fingerprint })
    });

    if (res.status === 200) {
      const data = await res.json();
      updateDisplay(data);
      localStorage.setItem('yaoi_choice_v1', type);
      showModal(`Thanks for voting ${type.toUpperCase()}!`);
    } else if (res.status === 403) {
      // Already voted according to server
      const data = await res.json();
      updateDisplay(data);
      const choice = data.choice || localStorage.getItem('yaoi_choice_v1') || 'unknown';
      localStorage.setItem('yaoi_choice_v1', choice);
      showModal(`You already voted for ${choice.toUpperCase()}.`);
    } else {
      // Other errors
      const data = await res.json().catch(() => ({}));
      console.error('Error response when clicking:', res.status, data);
      showModal('There was an error registering your vote. Please try again later.');
    }
  } catch (error) {
    console.error('Error clicking:', error);
    showModal('Network error while registering vote.');
  } finally {
    isRequestInFlight = false;
    yaoiBtn.disabled = false;
    yuriBtn.disabled = false;
  }
}

// Clear local vote (does not touch server)
function clearLocalVote() {
  localStorage.removeItem('yaoi_choice_v1');
  localStorage.removeItem('yaoi_fp_v1');
  // Recompute fingerprint for current session
  fingerprint = getFingerprint();
  hideModal();
  showModal('Local vote and fingerprint cleared. You can vote again from this browser.');
}

// Init startup
async function init() {
  fingerprint = getFingerprint();
  await loadCounts();

  // Check whether they've already voted on server
  const check = await checkVoted(fingerprint);
  updateDisplay(check);
  if (check.voted) {
    localStorage.setItem('yaoi_choice_v1', check.choice);
    showModal(`You already voted for ${check.choice.toUpperCase()}.`);
  }

  // Wire event listeners
  if (yaoiBtn) yaoiBtn.addEventListener('click', () => handleClick('yaoi', yaoiCount));
  if (yuriBtn) yuriBtn.addEventListener('click', () => handleClick('yuri', yuriCount));
  if (votedClose) votedClose.addEventListener('click', hideModal);
  if (clearVoteBtn) clearVoteBtn.addEventListener('click', clearLocalVote);
}

// Run init
init();