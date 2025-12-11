import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

const app = new Hono()

// Enable CORS
app.use('/api/*', cors())

// Serve static files
app.use('/static/*', serveStatic({ root: './public' }))

// API routes
app.get('/api/campaign-data', async (c) => {
  const data = await import('../src/data/campaignData.json')
  let campaigns = data.default
  
  // Filter by type
  const type = c.req.query('type')
  if (type) {
    campaigns = campaigns.filter(c => c.type === type)
  }
  
  // Filter by channel
  const channel = c.req.query('channel')
  if (channel) {
    campaigns = campaigns.filter(c => c.channel === channel)
  }
  
  // Filter by policy focus
  const policy = c.req.query('policy')
  if (policy) {
    campaigns = campaigns.filter(c => c.policy_focus === policy)
  }
  
  // Filter by location
  const location = c.req.query('location')
  if (location) {
    campaigns = campaigns.filter(c => c.location === location)
  }
  
  // Filter by search term
  const search = c.req.query('search')
  if (search) {
    campaigns = campaigns.filter(c => 
      c.content.toLowerCase().includes(search.toLowerCase()) ||
      c.policy_focus.toLowerCase().includes(search.toLowerCase()) ||
      c.location.toLowerCase().includes(search.toLowerCase())
    )
  }
  
  return c.json(campaigns)
})

app.get('/api/summary', async (c) => {
  const data = await import('../src/data/campaignData.json')
  const campaigns = data.default
  
  const summary = {
    totalActivities: campaigns.length,
    onlineActivities: campaigns.filter(c => c.type.includes('Online')).length,
    offlineActivities: campaigns.filter(c => c.type.includes('Offline')).length,
    channels: [...new Set(campaigns.map(c => c.channel))],
    locations: [...new Set(campaigns.filter(c => c.location !== 'N/A').map(c => c.location))],
    policyFocus: [...new Set(campaigns.map(c => c.policy_focus))],
    sentiment: [...new Set(campaigns.map(c => c.sentiment))]
  }
  
  return c.json(summary)
})

app.get('/api/analytics', async (c) => {
  const data = await import('../src/data/campaignData.json')
  const campaigns = data.default
  
  const analytics = {
    byType: {},
    byChannel: {},
    byPolicyFocus: {},
    byLocation: {},
    byMonth: {}
  }
  
  // วิเคราะห์ตามประเภท
  campaigns.forEach(campaign => {
    analytics.byType[campaign.type] = (analytics.byType[campaign.type] || 0) + 1
    analytics.byChannel[campaign.channel] = (analytics.byChannel[campaign.channel] || 0) + 1
    analytics.byPolicyFocus[campaign.policy_focus] = (analytics.byPolicyFocus[campaign.policy_focus] || 0) + 1
    
    if (campaign.location !== 'N/A') {
      analytics.byLocation[campaign.location] = (analytics.byLocation[campaign.location] || 0) + 1
    }
    
    // ดึงเดือนจากวันที่
    const month = campaign.date.match(/\d{4}-\d{2}/)?.[0] || 'Unknown'
    analytics.byMonth[month] = (analytics.byMonth[month] || 0) + 1
  })
  
  return c.json(analytics)
})

// Main dashboard page
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="th">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Dashboard วิเคราะห์การหาเสียง - เขต 6 อุดรธานี</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <style>
            body { font-family: 'Sarabun', sans-serif; }
            .card { transition: transform 0.2s; }
            .card:hover { transform: translateY(-2px); }
        </style>
    </head>
    <body class="bg-gray-50">
        <!-- Header -->
        <header class="bg-gradient-to-r from-blue-600 to-blue-800 text-white shadow-lg">
            <div class="container mx-auto px-6 py-4">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-4">
                        <i class="fas fa-chart-line text-3xl"></i>
                        <div>
                            <h1 class="text-2xl font-bold">Dashboard วิเคราะห์การหาเสียง</h1>
                            <p class="text-blue-100">เขต 6 อุดรธานี - ธนอนันต์ เมนะสวัสดิ์ (พรรคกล้าธรรม)</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <div class="text-sm text-blue-100">ข้อมูลการเลือกตั้ง 2566</div>
                        <div class="text-lg font-semibold">สรุปผลการหาเสียง</div>
                    </div>
                </div>
            </div>
        </header>

        <!-- Navigation -->
        <nav class="bg-white shadow-sm border-b">
            <div class="container mx-auto px-6">
                <div class="flex space-x-8">
                    <button onclick="showSection('overview')" class="nav-btn py-4 px-2 border-b-2 border-blue-600 text-blue-600 font-medium">
                        <i class="fas fa-tachometer-alt mr-2"></i>ภาพรวม
                    </button>
                    <button onclick="showSection('analytics')" class="nav-btn py-4 px-2 text-gray-600 hover:text-blue-600">
                        <i class="fas fa-chart-bar mr-2"></i>วิเคราะห์เชิงลึก
                    </button>
                    <button onclick="showSection('timeline')" class="nav-btn py-4 px-2 text-gray-600 hover:text-blue-600">
                        <i class="fas fa-calendar-alt mr-2"></i>ไทม์ไลน์
                    </button>
                </div>
            </div>
        </nav>

        <!-- Filter Controls -->
                <div class="bg-white rounded-lg shadow-md p-6 mb-6">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">
                        <i class="fas fa-filter mr-2 text-blue-600"></i>ตัวกรองข้อมูล
                    </h3>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">ประเภทกิจกรรม</label>
                            <select id="filter-type" class="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500">
                                <option value="">ทั้งหมด</option>
                                <option value="Online (Slogan)">ออนไลน์ - สโลแกน</option>
                                <option value="Online (Endorsement)">ออนไลน์ - รับรอง</option>
                                <option value="Offline (Mention)">ออฟไลน์ - พื้นที่</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">ช่องทาง</label>
                            <select id="filter-channel" class="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500">
                                <option value="">ทั้งหมด</option>
                                <option value="Facebook Group">Facebook Group</option>
                                <option value="TikTok">TikTok</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">นโยบาย</label>
                            <select id="filter-policy" class="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500">
                                <option value="">ทั้งหมด</option>
                                <option value="Local Engagement">การมีส่วนร่วมในพื้นที่</option>
                                <option value="Social Welfare/Aid">ความช่วยเหลือสังคม</option>
                                <option value="Core Slogan/Commitment">สโลแกนหลัก</option>
                                <option value="Political Alignment/Endorsement">การรับรองทางการเมือง</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-2">ค้นหา</label>
                            <input type="text" id="filter-search" placeholder="ค้นหาเนื้อหา..." 
                                   class="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500">
                        </div>
                    </div>
                    
                    <div class="mt-4 flex justify-end space-x-2">
                        <button onclick="applyFilters()" class="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
                            <i class="fas fa-search mr-2"></i>ค้นหา
                        </button>
                        <button onclick="clearFilters()" class="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors">
                            <i class="fas fa-times mr-2"></i>ล้าง
                        </button>
                    </div>
                </div>
            <div id="overview-section" class="section">
                <!-- Summary Cards -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <div class="bg-white rounded-lg shadow-md p-6 card">
                        <div class="flex items-center">
                            <div class="bg-blue-100 p-3 rounded-full">
                                <i class="fas fa-bullhorn text-blue-600 text-xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-gray-600 text-sm">กิจกรรมทั้งหมด</p>
                                <p id="total-activities" class="text-2xl font-bold text-gray-800">0</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow-md p-6 card">
                        <div class="flex items-center">
                            <div class="bg-green-100 p-3 rounded-full">
                                <i class="fas fa-wifi text-green-600 text-xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-gray-600 text-sm">ออนไลน์</p>
                                <p id="online-count" class="text-2xl font-bold text-gray-800">0</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow-md p-6 card">
                        <div class="flex items-center">
                            <div class="bg-orange-100 p-3 rounded-full">
                                <i class="fas fa-users text-orange-600 text-xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-gray-600 text-sm">ออฟไลน์</p>
                                <p id="offline-count" class="text-2xl font-bold text-gray-800">0</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow-md p-6 card">
                        <div class="flex items-center">
                            <div class="bg-purple-100 p-3 rounded-full">
                                <i class="fas fa-map-marker-alt text-purple-600 text-xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-gray-600 text-sm">พื้นที่</p>
                                <p id="locations-count" class="text-2xl font-bold text-gray-800">0</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Charts Row -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                    <div class="bg-white rounded-lg shadow-md p-6">
                        <h3 class="text-lg font-semibold text-gray-800 mb-4">
                            <i class="fas fa-chart-pie mr-2 text-blue-600"></i>แยกตามประเภทกิจกรรม
                        </h3>
                        <canvas id="typeChart" width="400" height="200"></canvas>
                    </div>
                    
                    <div class="bg-white rounded-lg shadow-md p-6">
                        <h3 class="text-lg font-semibold text-gray-800 mb-4">
                            <i class="fas fa-chart-bar mr-2 text-green-600"></i>แยกตามช่องทาง
                        </h3>
                        <canvas id="channelChart" width="400" height="200"></canvas>
                    </div>
                </div>

                <!-- Policy Focus -->
                <div class="bg-white rounded-lg shadow-md p-6 mb-8">
                    <h3 class="text-lg font-semibold text-gray-800 mb-4">
                        <i class="fas fa-target mr-2 text-purple-600"></i>นโยบายที่เน้น
                    </h3>
                    <div id="policy-focus" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <!-- Policy focus items will be inserted here -->
                    </div>
                </div>
            </div>

            <!-- Analytics Section -->
            <div id="analytics-section" class="section hidden">
                <div class="bg-white rounded-lg shadow-md p-6">
                    <h2 class="text-xl font-bold text-gray-800 mb-6">
                        <i class="fas fa-chart-line mr-2 text-blue-600"></i>วิเคราะห์เชิงลึก
                    </h2>
                    <div id="analytics-content">
                        <!-- Analytics content will be loaded here -->
                    </div>
                </div>
            </div>

            <!-- Timeline Section -->
            <div id="timeline-section" class="section hidden">
                <div class="bg-white rounded-lg shadow-md p-6">
                    <h2 class="text-xl font-bold text-gray-800 mb-6">
                        <i class="fas fa-calendar-alt mr-2 text-green-600"></i>ไทม์ไลน์กิจกรรม
                    </h2>
                    <div id="timeline-content">
                        <!-- Timeline content will be loaded here -->
                    </div>
                </div>
            </div>
        </main>

        <!-- Footer -->
        <footer class="bg-gray-800 text-white py-6 mt-12">
            <div class="container mx-auto px-6 text-center">
                <p>&copy; 2024 Dashboard วิเคราะห์การหาเสียง - เขต 6 อุดรธานี</p>
                <p class="text-gray-400 text-sm mt-2">ข้อมูลจากการเลือกตั้ง 2566</p>
            </div>
        </footer>

        <script src="/static/app.js"></script>
    </body>
    </html>
  `)
})

export default app