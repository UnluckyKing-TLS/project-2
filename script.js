// The Cat API Explorer - Core Functionality
// The Cat API Explorer - Core Functionality
// The Cat API Explorer - Core Functionality
const CAT_API_BASE = 'https://api.thecatapi.com/v1';
const API_HEADERS = {
    'x-api-key': 'live_5BD4z2pXUociW86AiqixWbAN2CeHsq7IFPntwZiEKtStSRcBKZ0tsnLjpb8kRlA3',
    'Content-Type': 'application/json'
};

// DOM Elements
const resultDiv = document.getElementById('result');
const loadingDiv = document.getElementById('loading');
const fallbackDiv = document.getElementById('fallback');
const breedInput = document.getElementById('breedInput');
const searchBtn = document.getElementById('searchBreedBtn');

// ====================
// CACHING DASHBOARD LOGIC
// ====================
const CacheDashboard = {
    data: new Map(),
    stats: { hits: 0, misses: 0 },
    maxSizeKB: 5000,
    currentSizeKB: 0,
    ttlMinutes: 5,
    forceLoadType: 'normal',

    init() {
        this.bindEvents();
        this.updateUI();
    },

    bindEvents() {
        document.getElementById('cdLoadFreshBtn')?.addEventListener('click', () => {
            this.forceLoadType = 'fresh';
            this.setStatus('Mode set to Load Fresh. Reloading data...');
            if (typeof getAllBreeds === 'function') getAllBreeds();
        });
        document.getElementById('cdLoadCacheBtn')?.addEventListener('click', () => {
            this.forceLoadType = 'cache';
            this.setStatus('Mode set to Load Cache. Reloading data...');
            if (typeof getAllBreeds === 'function') getAllBreeds();
        });
        document.getElementById('cdClearCacheBtn')?.addEventListener('click', () => {
            this.clear();
        });
        document.getElementById('cdApplyTtlBtn')?.addEventListener('click', () => {
            const val = parseInt(document.getElementById('cdTtlInput').value, 10);
            if (!isNaN(val) && val > 0) {
                this.ttlMinutes = val;
                document.getElementById('cdTtlDisplay').textContent = val;
                this.setStatus(`TTL updated to ${val} minutes.`);
            }
        });
    },

    calculateSize(value) {
        return (JSON.stringify(value).length * 2) / 1024;
    },

    set(key, value) {
        const itemSize = this.calculateSize(value);
        if (this.currentSizeKB + itemSize > this.maxSizeKB) {
            this.setStatus(`Storage quota exceeded. Could not cache ${key}.`);
            return;
        }

        const expiry = Date.now() + (this.ttlMinutes * 60 * 1000);
        if (this.data.has(key)) {
            this.currentSizeKB -= this.data.get(key).size;
        }

        this.data.set(key, { value, expiry, size: itemSize });
        this.currentSizeKB += itemSize;
        this.updateUI();
    },

    get(key) {
        const item = this.data.get(key);
        if (!item) {
            this.stats.misses++;
            this.updateUI();
            return null;
        }
        
        if (Date.now() > item.expiry) {
            this.currentSizeKB -= item.size;
            this.data.delete(key);
            this.stats.misses++;
            this.setStatus(`Cache expired for ${key}.`);
            this.updateUI();
            return null;
        }

        this.stats.hits++;
        this.updateUI();
        return item.value;
    },

    clear() {
        this.data.clear();
        this.stats.hits = 0;
        this.stats.misses = 0;
        this.currentSizeKB = 0;
        this.setStatus('Cache cleared successfully.');
        const terminalOutput = document.getElementById('cdTerminalOutput');
        if (terminalOutput) terminalOutput.textContent = 'Select a cache key to view details...';
        this.updateUI();
    },

    setStatus(text) {
        const statusEl = document.getElementById('cdStatusText');
        if (statusEl) statusEl.textContent = text;
    },

    showKeyDetails(key) {
        const item = this.data.get(key);
        const terminal = document.getElementById('cdTerminalOutput');
        if (!item || !terminal) return;
        
        const preview = JSON.stringify(item.value, null, 2);
        const displayData = preview.length > 500 ? preview.substring(0, 500) + '...\n[Truncated for display]' : preview;
        terminal.textContent = `KEY: ${key}\nSIZE: ${item.size.toFixed(2)} KB\nEXPIRES IN: ${Math.round((item.expiry - Date.now())/1000)}s\n\nDATA PREVIEW:\n${displayData}`;
    },

    updateUI() {
        const hitsEl = document.getElementById('cdHits');
        if (!hitsEl) return;
        
        hitsEl.textContent = this.stats.hits;
        document.getElementById('cdMisses').textContent = this.stats.misses;
        const total = this.stats.hits + this.stats.misses;
        const rate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(1) : 0;
        document.getElementById('cdHitRate').textContent = `${rate}%`;

        document.getElementById('cdSizeUsed').textContent = `${this.currentSizeKB.toFixed(1)} KB`;
        const utilization = ((this.currentSizeKB / this.maxSizeKB) * 100).toFixed(1);
        document.getElementById('cdUtilization').textContent = `${utilization}%`;

        const keysContainer = document.getElementById('cdKeysContainer');
        if (keysContainer) {
            keysContainer.innerHTML = '';
            for (const key of this.data.keys()) {
                const tag = document.createElement('div');
                tag.className = 'cd-key-tag';
                tag.textContent = key;
                tag.onclick = () => {
                    document.querySelectorAll('.cd-key-tag').forEach(el => el.classList.remove('active'));
                    tag.classList.add('active');
                    this.showKeyDetails(key);
                };
                keysContainer.appendChild(tag);
            }
        }
    }
};

const SmartFetch = async (key, fetcher) => {
    if (CacheDashboard.forceLoadType === 'fresh') {
        CacheDashboard.setStatus(`Data loaded fresh from API`);
        const data = await fetcher();
        CacheDashboard.set(key, data);
        CacheDashboard.forceLoadType = 'normal';
        return data;
    }
    
    if (CacheDashboard.forceLoadType === 'cache') {
        const cached = CacheDashboard.get(key);
        if (cached) {
            CacheDashboard.setStatus(`Data loaded strictly from cache`);
            CacheDashboard.forceLoadType = 'normal';
            return cached;
        } else {
            CacheDashboard.setStatus(`Cache forced but empty. Falling back to network.`);
            CacheDashboard.forceLoadType = 'normal';
        }
    }

    const cached = CacheDashboard.get(key);
    if (cached) {
        CacheDashboard.setStatus(`Data retrieved from cache`);
        return cached;
    }

    CacheDashboard.setStatus(`Fetching data from API...`);
    const data = await fetcher();
    CacheDashboard.set(key, data);
    CacheDashboard.setStatus(`Data loaded fresh from API`);
    return data;
};
const randomCatBtn = document.getElementById('randomCatBtn');
const breedListBtn = document.getElementById('breedListBtn');
const randomBreedBtn = document.getElementById('randomBreedBtn');
const showJsonBtn = document.getElementById('showJsonBtn');
const compareBreedsBtn = document.getElementById('compareBreedsBtn');

// Event Listeners
document.addEventListener('DOMContentLoaded', function () {
    CacheDashboard.init();
    
    // Add event listeners for main navigation
    if (randomCatBtn) randomCatBtn.addEventListener('click', getRandomCat);
    if (breedListBtn) breedListBtn.addEventListener('click', getAllBreeds);
    if (randomBreedBtn) randomBreedBtn.addEventListener('click', getRandomBreed);
    if (showJsonBtn) showJsonBtn.addEventListener('click', showJsonData);

    // Add event listener for search button
    if (searchBtn) {
        searchBtn.addEventListener('click', searchBreed);
    }
    // Add event listener for Enter key in search input
    if (breedInput) {
        breedInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') searchBreed();
        });
    }
    // Add event listener for compare breeds button
    if (compareBreedsBtn) {
        compareBreedsBtn.addEventListener('click', compareRandomBreeds);
    }
});
// Core Functions
async function getRandomCat() {
    showLoading();
    try {
        const response = await fetch(`${CAT_API_BASE}/images/search`, {
            headers: API_HEADERS
        });
        const data = await handleResponse(response);
        displayCatImage(data[0].url);
    } catch (error) {
        showError('Failed to fetch random cat. Please try again.');
    } finally {
        hideLoading();
    }
}

async function getAllBreeds() {
    showLoading();
    try {
        const data = await SmartFetch('cat_api_breeds_cache', async () => {
            const response = await fetch(`${CAT_API_BASE}/breeds`, {
                headers: API_HEADERS
            });
            return await handleResponse(response);
        });
        displayBreedList(data);
    } catch (error) {
        showError('Failed to fetch breeds. Please try again.');
    } finally {
        hideLoading();
    }
}

async function getRandomBreed() {
    showLoading();
    try {
        const breedsResponse = await fetch(`${CAT_API_BASE}/breeds`, {
            headers: API_HEADERS
        });
        const breeds = await handleResponse(breedsResponse);

        const randomBreed = breeds[Math.floor(Math.random() * breeds.length)];
        const imageResponse = await fetch(`${CAT_API_BASE}/images/search?breed_ids=${randomBreed.id}&limit=1`, {
            headers: API_HEADERS
        });
        const imageData = await handleResponse(imageResponse);

        displayBreedDetails(randomBreed, imageData[0]?.url);
    } catch (error) {
        showError('Failed to fetch random breed. Please try again.');
    } finally {
        hideLoading();
    }
}

async function searchBreed() {
    const searchTerm = breedInput.value.trim();
    if (!searchTerm) return;

    showLoading();
    try {
        const response = await fetch(`${CAT_API_BASE}/breeds`, {
            headers: API_HEADERS
        });
        const breeds = await handleResponse(response);

        const matchingBreeds = breeds.filter(breed =>
            breed.name.toLowerCase().includes(searchTerm.toLowerCase())
        );

        if (matchingBreeds.length === 0) {
            showError(`No breeds found matching "${searchTerm}"`);
            return;
        }

        const breed = matchingBreeds[0];
        const imageResponse = await fetch(`${CAT_API_BASE}/images/search?breed_ids=${breed.id}&limit=1`, {
            headers: API_HEADERS
        });
        const imageData = await handleResponse(imageResponse);

        displayBreedDetails(breed, imageData[0]?.url);
    } catch (error) {
        showError('Failed to search for breed. Please try again.');
    } finally {
        hideLoading();
    }
}

// Comparison Feature
async function compareRandomBreeds() {
    console.log('compareRandomBreeds called');
    showLoading();

    try {
        // 1. Fetch all breeds
        const response = await fetch(`${CAT_API_BASE}/breeds`, {
            headers: API_HEADERS
        });
        const breeds = await handleResponse(response);

        if (!Array.isArray(breeds) || breeds.length < 2) {
            throw new Error('Not enough breeds available for comparison');
        }

        // 2. Select two different random breeds
        const getRandomBreed = () => breeds[Math.floor(Math.random() * breeds.length)];
        let breed1 = getRandomBreed();
        let breed2 = getRandomBreed();

        // Ensure we have two different breeds
        while (breed1.id === breed2.id && breeds.length > 1) {
            breed2 = getRandomBreed();
        }

        console.log('Selected breeds:', {
            breed1: { id: breed1.id, name: breed1.name },
            breed2: { id: breed2.id, name: breed2.name }
        });

        // 3. Fetch images for both breeds in parallel
        const [image1, image2] = await Promise.all([
            fetchBreedImage(breed1.id),
            fetchBreedImage(breed2.id)
        ]);

        // 4. Display the comparison
        displayComparison(breed1, breed2, image1, image2);

    } catch (error) {
        console.error('Error in compareRandomBreeds:', error);
        showError('Failed to compare breeds. Please try again.');
    } finally {
        hideLoading();
    }
}

// Helper Functions
function getImageUrlWithSize(imageUrl, width = 500, height = 500) {
    if (!imageUrl) return imageUrl;
    // If it's already a placeholder, return as is
    if (imageUrl.includes('placeholder.com')) return imageUrl;

    // For The Cat API, we can add size parameters to the URL
    // This is a simplified example - adjust based on the actual API's capabilities
    try {
        const url = new URL(imageUrl);
        // Some CDNs allow resizing via URL parameters
        // This is just an example - the actual implementation depends on the image hosting service
        url.searchParams.set('w', width);
        url.searchParams.set('h', height);
        url.searchParams.set('fit', 'cover');
        return url.toString();
    } catch (e) {
        console.warn('Could not modify image URL for resizing:', e);
        return imageUrl;
    }
}

async function fetchBreedImage(breedId) {
    try {
        // Request a specific size from the API if supported
        const response = await fetch(`${CAT_API_BASE}/images/search?breed_ids=${breedId}&limit=1&size=med`, {
            headers: API_HEADERS
        });
        const data = await handleResponse(response);
        const imageUrl = data[0]?.url || 'https://via.placeholder.com/500x500?text=No+Image+Available';

        // Return the URL with size parameters if it's not a placeholder
        return getImageUrlWithSize(imageUrl, 500, 500);
    } catch (error) {
        console.error('Error fetching breed image:', error);
        return 'https://via.placeholder.com/500x500?text=Image+Not+Available';
    }
}

async function handleResponse(response) {
    if (!response.ok) {
        const error = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${error}`);
    }
    return response.json();
}

// Display Functions
function displayCatImage(catRef) {
    const emojis = ['😼', '😻', '😸', '🐱', '🐾'];
    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];

    const id = catRef.id || 'random-' + Date.now();
    const name = catRef.name || 'Random Cat';
    const imageUrl = catRef.imageUrl || catRef;

    // Create cat data object for favorites
    const catData = {
        id: id,
        name: name,
        imageUrl: imageUrl || 'https://via.placeholder.com/500x500?text=No+Image+Available',
        breed: name,
        origin: 'Unknown',
        description: 'Just a beautiful random feline friend!'
    };

    const favoriteButton = addFavoriteButton(catData);

    resultDiv.innerHTML = `
        <div class="screenshot-like-details" style="max-width: 600px; margin: 0 auto; text-align: center;">
            <h2 style="color: #2d3748; font-size: 1.5rem; margin-bottom: 1.5rem; display: flex; justify-content: center; align-items: center; gap: 0.5rem;">
                ${randomEmoji} ${name}
            </h2>
            
            <div style="margin-bottom: 2rem;">
                <img src="${catData.imageUrl}" 
                     alt="Random cat" 
                     style="width: 100%; max-height: 400px; object-fit: contain; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.1);"
                     onerror="this.src='https://via.placeholder.com/600x400?text=Image+Not+Available'"
                     loading="lazy">
            </div>



            <div style="background: #f8f9fa; border-radius: 12px; padding: 1.5rem; text-align: center; font-size: 0.85rem; color: #4a5568;">
                <p style="margin-bottom: 0.5rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${catData.imageUrl}">
                    <strong style="color: #2d3748;">Image URL:</strong> ${catData.imageUrl}
                </p>
                <p style="margin-bottom: 1.5rem;">
                    <strong style="color: #2d3748;">Source:</strong> The Cat API
                </p>
                <div style="display: flex; justify-content: center; gap: 1rem;">
                    ${favoriteButton}
                    <button id="getAnotherRandomBtn" class="api-button primary" style="background-color: #667eea; color: white;">
                        🔄 Get Another Cat
                    </button>
                </div>
            </div>
        </div>
    `;

    const getAnotherBtn = document.getElementById('getAnotherRandomBtn');
    if (getAnotherBtn && typeof window.getRandomCat === 'function') {
        getAnotherBtn.addEventListener('click', window.getRandomCat);
    }
}

function displayBreedList(breeds) {
    const breedsList =breeds.map(breed => `
        <div class="breed-item" onclick="fetchAndDisplayBreedDetails('${breed.id}')" style="cursor: pointer; transition: background 0.2s;">
            <h3>${breed.name}</h3>
            <p>${breed.origin || 'Origin not specified'}</p>
        </div>
    `).join('');

    resultDiv.innerHTML = `
        <div class="breed-list">
            <h2>All Cat Breeds (${breeds.length})</h2>
            <div class="breed-grid">${breedsList}</div>
        </div>
    `;
}

window.fetchAndDisplayBreedDetails = async function(breedId) {
    showLoading();
    try {
        const response = await fetch(`${CAT_API_BASE}/images/search?breed_ids=${breedId}&limit=1`, { headers: API_HEADERS });
        const data = await handleResponse(response);
        
        if (data && data.length > 0 && data[0].breeds && data[0].breeds.length > 0) {
            const breedObj = data[0].breeds[0];
            const imageUrl = data[0].url;
            displayBreedDetails(breedObj, imageUrl);
        } else {
            // Fallback if no specific image is registered
            const fallbackRes = await fetch(`${CAT_API_BASE}/breeds`, { headers: API_HEADERS });
            const allBreeds = await handleResponse(fallbackRes);
            const breedObj = allBreeds.find(b => b.id === breedId);
            if(breedObj) {
                displayBreedDetails(breedObj, null);
            } else {
                showError("Breed details not found.");
            }
        }
    } catch(err) {
        showError("Failed to fetch breed details.");
    } finally {
        hideLoading();
    }
};

function displayBreedDetails(breed, imageUrl) {
    // Generate an emoji for the title
    const emojis = ['😼', '😻', '😸', '🐱', '🐾'];
    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];

    // Create cat data object for favorites
    const catData = {
        id: breed.id,
        name: breed.name,
        imageUrl: imageUrl || 'https://via.placeholder.com/500x500?text=No+Image+Available',
        breed: breed.name,
        origin: breed.origin || 'Unknown',
        description: breed.description || 'No description available.'
    };

    const favoriteButton = addFavoriteButton(catData);

    resultDiv.innerHTML = `
        <div class="screenshot-like-details" style="max-width: 600px; margin: 0 auto; text-align: center;">
            <h2 style="color: #2d3748; font-size: 1.5rem; margin-bottom: 1.5rem; display: flex; justify-content: center; align-items: center; gap: 0.5rem;">
                ${randomEmoji} ${breed.name}
            </h2>
            
            <div style="margin-bottom: 2rem;">
                <img src="${catData.imageUrl}" 
                     alt="${breed.name}" 
                     style="width: 100%; max-height: 400px; object-fit: contain; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.1);"
                     onerror="this.src='https://via.placeholder.com/500x500?text=Image+Not+Available'"
                     loading="lazy">
            </div>
            
            <div style="color: #4a5568; margin-bottom: 2rem; font-size: 0.95rem; line-height: 1.6;">
                <p style="margin-bottom: 0.5rem;"><strong>Temperament:</strong> ${breed.temperament || 'N/A'}</p>
                <p style="margin-bottom: 0.5rem;"><strong>Origin:</strong> ${breed.origin || 'N/A'}</p>
                <p style="margin-bottom: 0.5rem;"><strong>Life Span:</strong> ${breed.life_span || 'N/A'}</p>
                <div style="margin-top: 1rem;">
                    <strong>About:</strong><br>
                    ${breed.description || 'No description available.'}
                </div>
            </div>
            
            <div style="background: #f8f9fa; border-radius: 12px; padding: 1.5rem; text-align: center; font-size: 0.85rem; color: #4a5568;">
                <p style="margin-bottom: 0.5rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${catData.imageUrl}">
                    <strong style="color: #2d3748;">Image URL:</strong> ${catData.imageUrl}
                </p>
                <p style="margin-bottom: 1.5rem;">
                    <strong style="color: #2d3748;">Source:</strong> The Cat API
                </p>
                <div style="display: flex; justify-content: center; gap: 1rem;">
                    ${favoriteButton}
                    <button id="getAnotherBreedPic" class="api-button primary" style="background-color: #667eea; color: white;">
                        🔄 Get Another Cat
                    </button>
                </div>
            </div>
        </div>
    `;

    // Bind event for getting another picture of the same breed
    const getAnotherBtn = document.getElementById('getAnotherBreedPic');
    if (getAnotherBtn) {
        getAnotherBtn.addEventListener('click', async () => {
            getAnotherBtn.disabled = true;
            getAnotherBtn.textContent = '🔄 Loading...';
            try {
                const imgRes = await fetch(`${CAT_API_BASE}/images/search?breed_ids=${breed.id}&limit=1`, { headers: API_HEADERS });
                const imgData = await handleResponse(imgRes);
                if (imgData && imgData.length > 0) {
                    displayBreedDetails(breed, imgData[0].url);
                }
            } catch (error) {
                console.error("Failed to fetch new breed image");
            } finally {
                if (document.body.contains(getAnotherBtn)) {
                    getAnotherBtn.disabled = false;
                    getAnotherBtn.textContent = '🔄 Get Another Cat';
                }
            }
        });
    }
}

function displayComparison(breed1, breed2, imageUrl1, imageUrl2) {
    resultDiv.innerHTML = `
        <div class="comparison-view">
            <h2 class="comparison-title">🐱 Cat Breed Comparison 🐱</h2>
            <div class="comparison-container">
                <div class="breed-card left">
                    <div class="breed-image">
                        <img src="${imageUrl1}" alt="${breed1.name}" onerror="this.src='https://via.placeholder.com/400x300?text=No+Image+Available'">
                    </div>
                    <div class="breed-info">
                        <h3>${breed1.name}</h3>
                        <p><strong>Origin:</strong> ${breed1.origin || 'N/A'}</p>
                        <p><strong>Life Span:</strong> ${breed1.life_span || 'N/A'}</p>
                        <p><strong>Temperament:</strong> ${breed1.temperament || 'N/A'}</p>
                        ${breed1.description ? `<p>${breed1.description}</p>` : ''}
                    </div>
                </div>
                
                <div class="vs-circle">VS</div>
                
                <div class="breed-card right">
                    <div class="breed-image">
                        <img src="${imageUrl2}" alt="${breed2.name}" onerror="this.src='https://via.placeholder.com/400x300?text=No+Image+Available'">
                    </div>
                    <div class="breed-info">
                        <h3>${breed2.name}</h3>
                        <p><strong>Origin:</strong> ${breed2.origin || 'N/A'}</p>
                        <p><strong>Life Span:</strong> ${breed2.life_span || 'N/A'}</p>
                        <p><strong>Temperament:</strong> ${breed2.temperament || 'N/A'}</p>
                        ${breed2.description ? `<p>${breed2.description}</p>` : ''}
                    </div>
                </div>
            </div>
            <div class="button-container" style="text-align: center; margin-top: 20px;">
                <button id="compareAgainBtn" class="api-button primary" style="margin: 0 auto;">
                    🔄 Compare Different Breeds
                </button>
            </div>
        </div>
    `;

    // Add event listener for the "Compare Again" button
    document.getElementById('compareAgainBtn').addEventListener('click', compareRandomBreeds);
}

// Utility Functions
function showLoading() {
    if (loadingDiv) loadingDiv.classList.remove('hidden');
    if (resultDiv) resultDiv.classList.add('hidden');
    if (fallbackDiv) fallbackDiv.classList.add('hidden');

    // Hide stock chart container if it exists
    const stockChartContainer = document.getElementById('stockChartContainer');
    if (stockChartContainer) stockChartContainer.classList.add('hidden');
}

function hideLoading() {
    if (loadingDiv) loadingDiv.classList.add('hidden');
    if (resultDiv) resultDiv.classList.remove('hidden');
}

function showError(message) {
    if (resultDiv) {
        resultDiv.innerHTML = `
            <div class="error-message">
                <p>${message}</p>
                <button onclick="window.location.reload()" class="api-button">Try Again</button>
            </div>
        `;
    }
    hideLoading();
}


async function showJsonData() {
    showLoading();
    try {
        const response = await fetch(`${CAT_API_BASE}/breeds`, {
            headers: API_HEADERS
        });
        const data = await handleResponse(response);

        // Format the JSON with indentation for better readability
        const formattedJson = JSON.stringify(data, null, 2);

        // Display the JSON in a pre-formatted block
        resultDiv.innerHTML = `
            <div class="json-container">
                <pre><code>${formattedJson}</code></pre>
                <button onclick="copyToClipboard()" class="api-button" style="margin-top: 1rem;">
                    📋 Copy JSON to Clipboard
                </button>
            </div>
        `;
    } catch (error) {
        console.error('Error fetching JSON data:', error);
        showError('Failed to fetch JSON data. Please try again.');
    } finally {
        hideLoading();
    }
}

// Helper function to copy JSON to clipboard
function copyToClipboard() {
    const pre = document.querySelector('pre');
    if (pre) {
        navigator.clipboard.writeText(pre.textContent)
            .then(() => {
                const button = document.querySelector('button[onclick="copyToClipboard()"]');
                if (button) {
                    const originalText = button.textContent;
                    button.textContent = '✅ Copied!';
                    setTimeout(() => {
                        button.textContent = originalText;
                    }, 2000);
                }
            })
            .catch(err => {
                console.error('Failed to copy text: ', err);
            });
    }
}
// Make compareRandomBreeds available globally
window.compareRandomBreeds = compareRandomBreeds;

// ====================
// FAVORITES FUNCTIONALITY
// ====================

// Initialize favorites array from localStorage or create empty array
let favorites = JSON.parse(localStorage.getItem('catFavorites')) || [];

// Function to save favorites to localStorage
function saveFavorites() {
    localStorage.setItem('catFavorites', JSON.stringify(favorites));
}

// Function to add a cat to favorites
function addToFavorites(catData) {
    if (!favorites.some(cat => cat.id === catData.id)) {
        favorites.push(catData);
        saveFavorites();
        return true;
    }
    return false;
}

// Function to remove a cat from favorites
function removeFromFavorites(catId) {
    const initialLength = favorites.length;
    favorites = favorites.filter(cat => cat.id !== catId);
    if (favorites.length !== initialLength) {
        saveFavorites();
        return true;
    }
    return false;
}

// Function to check if a cat is in favorites
function isInFavorites(catId) {
    return favorites.some(cat => cat.id === catId);
}

// Render favorites in the modal
function renderFavorites() {
    const favoritesList = document.getElementById('favoritesList');
    if (!favoritesList) return;

    if (favorites.length === 0) {
        favoritesList.innerHTML = `
            <div class="favorites-empty">
                <span class="emoji">😺</span>
                <p>No favorite cats yet!</p>
                <p>Click the ❤️ button to add some.</p>
            </div>
        `;
        return;
    }

    favoritesList.innerHTML = favorites.map(cat => `
        <div class="favorite-item" data-id="${cat.id}">
            <img src="${cat.imageUrl}" 
                 alt="${cat.name || 'Cat image'}" 
                 onerror="this.src='https://via.placeholder.com/300x200?text=Image+Not+Available'"
                 loading="lazy">
            <button class="remove-favorite" 
                    onclick="event.stopPropagation(); removeFavorite('${cat.id}')" 
                    aria-label="Remove from favorites">
                ×
            </button>
            ${cat.name ? `
                <div class="favorite-info">
                    <h3>${cat.name}</h3>
                </div>
            ` : ''}
        </div>
    `).join('');

    // Add click handler to open image in full view
    document.querySelectorAll('.favorite-item').forEach(item => {
        item.addEventListener('click', (e) => {
            // Don't trigger if clicking the remove button
            if (!e.target.closest('.remove-favorite')) {
                const img = item.querySelector('img');
                if (img) {
                    window.open(img.src, '_blank');
                }
            }
        });
    });
}

// Function to toggle favorite status
function toggleFavorite(catData) {
    const isFavorited = isInFavorites(catData.id);
    let success = false;

    if (isFavorited) {
        success = removeFromFavorites(catData.id);
    } else {
        success = addToFavorites(catData);
    }

    if (success) {
        renderFavorites();
        return !isFavorited; // Return new favorite status
    }
    return isFavorited;
}

// Remove a favorite and update the UI
function removeFavorite(catId) {
    const wasRemoved = removeFromFavorites(catId);
    if (wasRemoved) {
        const favoriteItem = document.querySelector(`.favorite-item[data-id="${catId}"]`);
        if (favoriteItem) {
            // Add fade out animation
            favoriteItem.style.opacity = '0';
            favoriteItem.style.transform = 'translateY(10px)';
            favoriteItem.style.transition = 'opacity 0.3s ease, transform 0.3s ease';

            // Remove from DOM after animation
            setTimeout(() => {
                favoriteItem.remove();

                // Check if there are no more favorites
                const favoritesList = document.getElementById('favoritesList');
                if (favoritesList && favoritesList.children.length === 0) {
                    renderFavorites(); // Show empty state
                }
            }, 300);
        }

        // Update any favorite buttons on the page
        document.querySelectorAll('.favorite-btn').forEach(btn => {
            if (btn.dataset.catId === catId) {
                btn.textContent = '❤️ Add to Favorites';
                btn.classList.remove('saved');
            }
        });
    }
}

// Make removeFavorite available globally
window.removeFavorite = removeFavorite;

// Add favorite button to cat display
function addFavoriteButton(catData) {
    const isFavorited = isInFavorites(catData.id);
    return `
        <button class="favorite-btn ${isFavorited ? 'saved' : ''}" 
                data-cat-id="${catData.id}"
                onclick="handleFavoriteClick(event, ${JSON.stringify(catData).replace(/"/g, '&quot;')})">
            ${isFavorited ? '❤️ Saved to Favorites' : '❤️ Add to Favorites'}
        </button>
    `;
}

// Handle favorite button click
window.handleFavoriteClick = function (event, catData) {
    const newFavoriteStatus = toggleFavorite(catData);
    const button = event.target.closest('.favorite-btn');
    if (button) {
        button.textContent = newFavoriteStatus ? '❤️ Saved to Favorites' : '❤️ Add to Favorites';
        button.classList.toggle('saved', newFavoriteStatus);
    }
};

// Initialize favorites modal with smooth animations
function initFavoritesModal() {
    const modal = document.getElementById('favoritesModal');
    const btn = document.getElementById('viewFavoritesBtn');
    const closeBtn = modal ? modal.querySelector('.close') : null;

    if (!modal || !btn || !closeBtn) return;

    // Show modal with animation
    const showModal = () => {
        if (modal) {
            modal.style.display = 'block';
            // Force reflow to enable the transition
            void modal.offsetWidth;
            modal.classList.add('show');
            renderFavorites();
            // Prevent body scroll when modal is open
            document.body.style.overflow = 'hidden';
        }
    };

    // Hide modal with animation
    const hideModal = () => {
        if (modal) {
            modal.classList.remove('show');
            // Allow body scroll after animation completes
            setTimeout(() => {
                if (modal && !modal.classList.contains('show')) {
                    modal.style.display = 'none';
                    document.body.style.overflow = '';
                }
            }, 300); // Match this with the CSS transition duration
        }
    };

    // Toggle modal visibility
    btn.onclick = showModal;
    closeBtn.onclick = hideModal;

    // Close when clicking outside the modal
    window.onclick = (event) => {
        if (event.target === modal) {
            hideModal();
        }
    };

    // Close with Escape key
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && modal.style.display === 'block') {
            hideModal();
        }
    });
}


// Initialize the favorites modal when the page loads
document.addEventListener('DOMContentLoaded', function () {
    // Your existing DOMContentLoaded code here...

    // Add this at the end of the existing DOMContentLoaded function
    initFavoritesModal();
    renderFavorites();
});

/*
STUDENT INSTRUCTIONS:

1. START HERE: Complete TODO 1 (getRandomCat) first
   - This is the easiest function to get you started
   - Use The Cat API documentation: https://thecatapi.com/

2. TESTING: After each TODO, test your function by clicking the buttons

3. DEBUGGING TIPS:
   - Open browser Developer Tools (F12)
   - Check the Console tab for error messages
   - Use console.log() to see what data you're getting from the API

4. API ENDPOINTS TO USE:
   - Random cat image: https://api.thecatapi.com/v1/images/search
   - All breeds: https://api.thecatapi.com/v1/breeds
   - Specific breed: https://api.thecatapi.com/v1/images/search?breed_ids={breed-id}

5. IMPORTANT: The Cat API returns arrays, not objects with status!
   - Random image returns: [{url: "...", id: "...", breeds: [...]}]
   - Breeds list returns: [{id: "abys", name: "Abyssinian", ...}, ...]

6. SUCCESS CRITERIA:
   - All 5 buttons work correctly
   - Loading states show while fetching
   - Error handling works when you test with invalid breeds
   - JSON display shows formatted data

7. HAVE FUN! The Cat API is free for basic usage and provides rich breed information,
   making it perfect for learning API integration basics.
*/

// ====================
// STOCK CHART INTEGRATION (TODO 3: Bar Chart Sorting)
// ====================

let stockChartInstance = null;
let currentStockData = null;
let currentStockSort = 'az';

document.addEventListener('DOMContentLoaded', function () {
    const showPriceChartBtn = document.getElementById('showPriceChartBtn');
    if (showPriceChartBtn) {
        showPriceChartBtn.addEventListener('click', showStockChart);
    }

    document.getElementById('sortAZ')?.addEventListener('click', () => sortStockChart('az'));
    document.getElementById('sortZA')?.addEventListener('click', () => sortStockChart('za'));
    document.getElementById('sortPrice')?.addEventListener('click', () => sortStockChart('price'));
});

async function showStockChart() {
    // Hide cat API results, show loading
    showLoading();

    // Ensure stock chart container is shown
    const stockChartContainer = document.getElementById('stockChartContainer');
    if (stockChartContainer) stockChartContainer.classList.remove('hidden');

    // Reset or initialize chart
    if (!stockChartInstance) {
        initializeStockChart();
    }

    try {
        const stockData = await simulateStockAPI();

        currentStockData = {
            labels: [...stockData.labels],
            prices: [...stockData.prices],
            colors: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']
        };

        updateStockChart();
        sortStockChart(currentStockSort);
    } catch (error) {
        console.error('Failed to load stock data:', error);
    } finally {
        // We handle loading hide manually since the default displays Cat API results again
        if (loadingDiv) loadingDiv.classList.add('hidden');
    }
}

function initializeStockChart() {
    const ctx = document.getElementById('stockChart').getContext('2d');
    stockChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Popularity Score',
                data: [],
                backgroundColor: [],
                borderColor: [],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            plugins: {
                title: { display: false },
                legend: { display: false }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

function updateStockChart() {
    if (!stockChartInstance || !currentStockData) return;

    stockChartInstance.data.labels = currentStockData.labels;
    stockChartInstance.data.datasets[0].data = currentStockData.prices;
    stockChartInstance.data.datasets[0].backgroundColor = currentStockData.colors;
    stockChartInstance.data.datasets[0].borderColor = currentStockData.colors;
    stockChartInstance.update();
}

function sortStockChart(sortType) {
    if (!currentStockData || currentStockData.labels.length === 0) return;

    // Update active buttons
    ['sortAZ', 'sortZA', 'sortPrice'].forEach(id => {
        document.getElementById(id)?.classList.remove('active');
        document.getElementById(id)?.style.setProperty('background-color', '');
        document.getElementById(id)?.style.setProperty('color', '#4a5568');
    });

    const btnIdMap = { 'az': 'sortAZ', 'za': 'sortZA', 'price': 'sortPrice' };
    const activeBtn = document.getElementById(btnIdMap[sortType]);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.backgroundColor = '#9f7aea';
        activeBtn.style.color = 'white';
    }

    currentStockSort = sortType;

    // Sort logic
    const indices = currentStockData.labels.map((_, i) => i);
    indices.sort((a, b) => {
        if (sortType === 'az') return currentStockData.labels[a].localeCompare(currentStockData.labels[b]);
        if (sortType === 'za') return currentStockData.labels[b].localeCompare(currentStockData.labels[a]);
        if (sortType === 'price') return currentStockData.prices[b] - currentStockData.prices[a];
        return 0;
    });

    currentStockData.labels = indices.map(i => currentStockData.labels[i]);
    currentStockData.prices = indices.map(i => currentStockData.prices[i]);
    currentStockData.colors = indices.map(i => currentStockData.colors[i]);

    updateStockChart();
}

async function simulateStockAPI() {
    await new Promise(resolve => setTimeout(resolve, 800));
    // Replaced stock companies with Cat Breeds
    const catBreeds = ['Siamese', 'Persian', 'Maine Coon', 'Sphynx', 'Bengal'];
    const prices = catBreeds.map(() => Math.floor(Math.random() * 200) + 100);
    return { labels: catBreeds, prices: prices };
}

