// Global variables
let campaignData = [];
let summaryData = {};
let analyticsData = {};
let charts = {};
let filteredData = [];

// Initialize dashboard
document.addEventListener('DOMContentLoaded', async function() {
    await loadData();
    updateSummaryCards();
    createCharts();
    loadPolicyFocus();
});

// Load data from API
async function loadData(filters = {}) {
    try {
        // Build query string
        const queryParams = new URLSearchParams();
        Object.keys(filters).forEach(key => {
            if (filters[key]) queryParams.append(key, filters[key]);
        });
        
        const [campaignRes, summaryRes, analyticsRes] = await Promise.all([
            axios.get(`/api/campaign-data?${queryParams.toString()}`),
            axios.get('/api/summary'),
            axios.get('/api/analytics')
        ]);
        
        campaignData = campaignRes.data;
        filteredData = campaignData; // Store filtered data
        summaryData = summaryRes.data;
        analyticsData = analyticsRes.data;
        
    } catch (error) {
        console.error('Error loading data:', error);
        showError('ไม่สามารถโหลดข้อมูลได้');
    }
}

// Update summary cards
function updateSummaryCards() {
    document.getElementById('total-activities').textContent = summaryData.totalActivities || 0;
    document.getElementById('online-count').textContent = summaryData.onlineActivities || 0;
    document.getElementById('offline-count').textContent = summaryData.offlineActivities || 0;
    document.getElementById('locations-count').textContent = summaryData.locations?.length || 0;
}

// Create charts
function createCharts() {
    createTypeChart();
    createChannelChart();
}

// Chart: Activity Types
function createTypeChart() {
    const ctx = document.getElementById('typeChart').getContext('2d');
    const typeData = analyticsData.byType || {};
    
    charts.typeChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(typeData),
            datasets: [{
                data: Object.values(typeData),
                backgroundColor: [
                    '#3B82F6',
                    '#10B981',
                    '#F59E0B',
                    '#EF4444',
                    '#8B5CF6'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// Chart: Channels
function createChannelChart() {
    const ctx = document.getElementById('channelChart').getContext('2d');
    const channelData = analyticsData.byChannel || {};
    
    charts.channelChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: Object.keys(channelData),
            datasets: [{
                label: 'จำนวนกิจกรรม',
                data: Object.values(channelData),
                backgroundColor: '#10B981',
                borderColor: '#059669',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// Load policy focus
function loadPolicyFocus() {
    const policyFocus = summaryData.policyFocus || [];
    const policyContainer = document.getElementById('policy-focus');
    
    policyContainer.innerHTML = policyFocus.map(policy => {
        const count = campaignData.filter(c => c.policy_focus === policy).length;
        const icons = {
            'Local Engagement': 'fas fa-handshake',
            'Social Welfare/Aid': 'fas fa-heart',
            'Core Slogan/Commitment': 'fas fa-flag',
            'Positioning/Agriculture': 'fas fa-seedling',
            'Political Alignment/Endorsement': 'fas fa-users'
        };
        
        return `
            <div class="bg-gray-50 rounded-lg p-4 border">
                <div class="flex items-center mb-2">
                    <i class="${icons[policy] || 'fas fa-star'} text-blue-600 mr-2"></i>
                    <span class="font-medium text-gray-800">${policy}</span>
                </div>
                <div class="text-2xl font-bold text-blue-600">${count}</div>
                <div class="text-sm text-gray-600">กิจกรรม</div>
            </div>
        `;
    }).join('');
}

// Navigation functions
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.add('hidden');
    });
    
    // Show selected section
    document.getElementById(`${sectionName}-section`).classList.remove('hidden');
    
    // Update nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('border-b-2', 'border-blue-600', 'text-blue-600');
        btn.classList.add('text-gray-600');
    });
    
    event.target.classList.add('border-b-2', 'border-blue-600', 'text-blue-600');
    event.target.classList.remove('text-gray-600');
    
    // Load section specific content
    switch(sectionName) {
        case 'analytics':
            loadAnalytics();
            break;
        case 'timeline':
            loadTimeline();
            break;
    }
}

// Load analytics section
async function loadAnalytics() {
    const analyticsContainer = document.getElementById('analytics-content');
    
    analyticsContainer.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-gray-50 rounded-lg p-4">
                <h4 class="font-semibold text-gray-800 mb-3">กิจกรรมตามนโยบาย</h4>
                <canvas id="policyChart"></canvas>
            </div>
            
            <div class="bg-gray-50 rounded-lg p-4">
                <h4 class="font-semibold text-gray-800 mb-3">กิจกรรมตามพื้นที่</h4>
                <canvas id="locationChart"></canvas>
            </div>
        </div>
        
        <div class="mt-6">
            <h4 class="font-semibold text-gray-800 mb-3">กิจกรรมตามเดือน</h4>
            <canvas id="monthlyChart"></canvas>
        </div>
    `;
    
    // Create analytics charts
    setTimeout(() => {
        createPolicyChart();
        createLocationChart();
        createMonthlyChart();
    }, 100);
}

// Create policy chart
function createPolicyChart() {
    const ctx = document.getElementById('policyChart').getContext('2d');
    const policyData = analyticsData.byPolicyFocus || {};
    
    new Chart(ctx, {
        type: 'pie',
        data: {
            labels: Object.keys(policyData),
            datasets: [{
                data: Object.values(policyData),
                backgroundColor: [
                    '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
                    '#06B6D4', '#84CC16', '#F97316'
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// Create location chart
function createLocationChart() {
    const ctx = document.getElementById('locationChart').getContext('2d');
    const locationData = analyticsData.byLocation || {};
    
    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: Object.keys(locationData),
            datasets: [{
                label: 'จำนวนกิจกรรม',
                data: Object.values(locationData),
                backgroundColor: '#F59E0B',
                borderColor: '#D97706',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            indexAxis: 'y',
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// Create monthly chart
function createMonthlyChart() {
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    const monthlyData = analyticsData.byMonth || {};
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: Object.keys(monthlyData),
            datasets: [{
                label: 'กิจกรรม',
                data: Object.values(monthlyData),
                borderColor: '#8B5CF6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// Load timeline section
function loadTimeline() {
    const timelineContainer = document.getElementById('timeline-content');
    
    // Sort campaigns by date
    const sortedCampaigns = [...campaignData].sort((a, b) => {
        const dateA = new Date(a.date.replace(' (Est.)', ''));
        const dateB = new Date(b.date.replace(' (Est.)', ''));
        return dateB - dateA;
    });
    
    timelineContainer.innerHTML = `
        <div class="space-y-4">
            ${sortedCampaigns.map((campaign, index) => `
                <div class="flex items-start space-x-4 p-4 bg-gray-50 rounded-lg">
                    <div class="flex-shrink-0">
                        <div class="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold">
                            ${index + 1}
                        </div>
                    </div>
                    <div class="flex-grow">
                        <div class="flex items-center justify-between mb-2">
                            <h5 class="font-semibold text-gray-800">${campaign.policy_focus}</h5>
                            <span class="text-sm text-gray-500">${campaign.date}</span>
                        </div>
                        <p class="text-gray-700 mb-2">${campaign.content}</p>
                        <div class="flex items-center space-x-4 text-sm text-gray-600">
                            <span><i class="fas fa-tag mr-1"></i>${campaign.type}</span>
                            <span><i class="fas fa-broadcast-tower mr-1"></i>${campaign.channel}</span>
                            ${campaign.location !== 'N/A' ? `<span><i class="fas fa-map-marker-alt mr-1"></i>${campaign.location}</span>` : ''}
                            <span class="text-green-600"><i class="fas fa-smile mr-1"></i>${campaign.sentiment}</span>
                        </div>
                        ${campaign.source_url ? `
                            <div class="mt-2">
                                <a href="${campaign.source_url}" target="_blank" class="text-blue-600 hover:text-blue-800 text-sm">
                                    <i class="fas fa-external-link-alt mr-1"></i>ดูแหล่งที่มา
                                </a>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

// Utility functions
function showError(message) {
    alert(`ข้อผิดพลาด: ${message}`);
}

// Filter functions
function applyFilters() {
    const filters = {
        type: document.getElementById('filter-type').value,
        channel: document.getElementById('filter-channel').value,
        policy: document.getElementById('filter-policy').value,
        search: document.getElementById('filter-search').value
    };
    
    loadData(filters).then(() => {
        updateSummaryCards();
        updateCharts();
    });
}

function clearFilters() {
    document.getElementById('filter-type').value = '';
    document.getElementById('filter-channel').value = '';
    document.getElementById('filter-policy').value = '';
    document.getElementById('filter-search').value = '';
    
    loadData().then(() => {
        updateSummaryCards();
        updateCharts();
    });
}

function updateCharts() {
    // Update charts with new data
    if (charts.typeChart) {
        charts.typeChart.destroy();
    }
    if (charts.channelChart) {
        charts.channelChart.destroy();
    }
    
    // Recreate charts with filtered data
    createTypeChart();
    createChannelChart();
    loadPolicyFocus();
}

// Export functions for global use
window.showSection = showSection;
window.applyFilters = applyFilters;
window.clearFilters = clearFilters;