// DOM Elements
const yaoiBtn = document.getElementById('yaoiBtn');
const yuriBtn = document.getElementById('yuriBtn');
const yaoiCount = document.getElementById('yaoiCount');
const yuriCount = document.getElementById('yuriCount');

// Load initial counts
async function loadCounts() {
    try {
        const response = await fetch('/api/counts');
        const data = await response.json();
        updateDisplay(data);
    } catch (error) {
        console.error('Error loading counts:', error);
    }
}

// Update display
function updateDisplay(data) {
    yaoiCount.textContent = data.yaoi.toLocaleString();
    yuriCount.textContent = data.yuri.toLocaleString();
}

// Handle click
async function handleClick(type, countElement) {
    try {
        // Add animation
        countElement.classList.add('animate');
        setTimeout(() => countElement.classList.remove('animate'), 400);

        // Send to backend
        const response = await fetch(`/api/click/${type}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();
        updateDisplay(data);
    } catch (error) {
        console.error('Error clicking:', error);
    }
}

// Event listeners
yaoiBtn.addEventListener('click', () => handleClick('yaoi', yaoiCount));
yuriBtn.addEventListener('click', () => handleClick('yuri', yuriCount));

// Load counts on page load
loadCounts();
