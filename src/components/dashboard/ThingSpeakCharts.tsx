import { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface ThingSpeakData {
  channel: {
    id: number;
    name: string;
    description: string;
    created_at: string;
    updated_at: string;
  };
  feeds: Array<{
    created_at: string;
    entry_id: number;
    field1: string; // Temperature
    field2: string; // Humidity
    field3: string; // CO2
    field4: string; // Carbon Monoxide
  }>;
}

interface ChartData {
  time: string;
  value: number | null;
}

export function ThingSpeakCharts() {
  const [data, setData] = useState<ThingSpeakData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("temperature");
  const [timeRange, setTimeRange] = useState<string>("hour");
  
  const CHANNEL_ID = "3111993";
  const API_KEY = "FWZVQI3THXH3CZH7";
  
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      let results = 60; // Default to 1 hour (60 results at 1 minute intervals)
      
      if (timeRange === "day") {
        results = 288; // 24 hours (5-minute intervals)
      } else if (timeRange === "week") {
        results = 336; // 7 days (30-minute intervals)
      }
      
      const response = await axios.get<ThingSpeakData>(
        `https://api.thingspeak.com/channels/${CHANNEL_ID}/feed.json`,
        {
          params: {
            api_key: API_KEY,
            results
          }
        }
      );
      
      setData(response.data);
    } catch (err) {
      console.error("Error fetching ThingSpeak data:", err);
      setError("Failed to fetch sensor data. Please try again later.");
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => {
    fetchData();
    
    // Set up auto-refresh every 15 seconds
    const intervalId = setInterval(fetchData, 15000);
    
    return () => clearInterval(intervalId);
  }, [timeRange]);
  
  const formatChartData = (fieldNumber: 1 | 2 | 3 | 4): ChartData[] => {
    if (!data || !data.feeds) return [];
    
    return data.feeds.map(feed => {
      const fieldKey = `field${fieldNumber}` as keyof typeof feed;
      // Parse and validate the value
      let value = parseFloat(feed[fieldKey] as string) || 0;
      
      // Apply data validation based on sensor type
      switch (fieldNumber) {
        case 1: // Temperature
          // Temperature values should be reasonable (e.g., -50°C to 100°C)
          if (value < -50 || value > 100) {
            value = null; // Exclude invalid temperatures
          }
          break;
        case 2: // Humidity
          // Humidity should be between 0-100%
          if (value < 0 || value > 100) {
            value = null;
          }
          break;
        case 3: // CO2
          // CO2 levels typically between 400-5000 ppm in normal environments
          if (value < 0 || value > 5000) {
            value = null;
          }
          break;
        case 4: // Carbon Monoxide
          // CO levels typically between 0-100 ppm
          if (value < 0 || value > 100) {
            value = null;
          }
          break;
      }
      
      // Format timestamp to readable format
      const date = new Date(feed.created_at);
      let timeFormat: string;
      
      if (timeRange === "hour") {
        timeFormat = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (timeRange === "day") {
        timeFormat = `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
      } else {
        timeFormat = date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      }
      
      return {
        time: timeFormat,
        value
      };
    });
  };
  
  const getChartColor = (sensor: string): string => {
    switch (sensor) {
      case "temperature":
        return "#ef4444"; // Red for temperature
      case "humidity":
        return "#3b82f6"; // Blue for humidity
      case "co2":
        return "#22c55e"; // Green for CO2
      case "co":
        return "#f97316"; // Orange for CO
      default:
        return "#8b5cf6"; // Purple default
    }
  };
  
  const getSensorUnit = (sensor: string): string => {
    switch (sensor) {
      case "temperature":
        return "°C";
      case "humidity":
        return "%";
      case "co2":
      case "co":
        return "ppm";
      default:
        return "";
    }
  };
  
  // Get min/max/avg values for active chart
  const getDataStats = (chartData: ChartData[]) => {
    if (!chartData.length) return { min: 0, max: 0, avg: 0 };
    
    // Filter out null values
    const validData = chartData.filter(item => item.value !== null);
    if (!validData.length) return { min: 0, max: 0, avg: 0 };
    
    const values = validData.map(item => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const sum = values.reduce((a, b) => a + b, 0);
    const avg = parseFloat((sum / values.length).toFixed(1));
    
    return { min, max, avg };
  };
  
  const renderActiveChart = () => {
    let fieldNumber: 1 | 2 | 3 | 4;
    let title: string;
    
    switch (activeTab) {
      case "temperature":
        fieldNumber = 1;
        title = "Temperature";
        break;
      case "humidity":
        fieldNumber = 2;
        title = "Humidity";
        break;
      case "co2":
        fieldNumber = 3;
        title = "CO₂ Level";
        break;
      case "co":
        fieldNumber = 4;
        title = "Carbon Monoxide";
        break;
      default:
        fieldNumber = 1;
        title = "Temperature";
    }
    
    const chartData = formatChartData(fieldNumber);
    
    // Check if there are any invalid data points filtered out
    const totalDataPoints = data?.feeds?.length || 0;
    const validDataPoints = chartData.filter(item => item.value !== null).length;
    const hasInvalidData = totalDataPoints > validDataPoints;
    
    const stats = getDataStats(chartData);
    const unit = getSensorUnit(activeTab);
    const color = getChartColor(activeTab);
    
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3 text-sm">
          <div className="bg-black/20 backdrop-blur-sm p-2 rounded-lg">
            <span className="text-white/70">Min:</span> <span className="font-semibold text-white">{stats.min}{unit}</span>
          </div>
          <div className="bg-black/20 backdrop-blur-sm p-2 rounded-lg">
            <span className="text-white/70">Max:</span> <span className="font-semibold text-white">{stats.max}{unit}</span>
          </div>
          <div className="bg-black/20 backdrop-blur-sm p-2 rounded-lg">
            <span className="text-white/70">Avg:</span> <span className="font-semibold text-white">{stats.avg}{unit}</span>
          </div>
        </div>
        
        {hasInvalidData && (
          <div className="bg-yellow-500/20 backdrop-blur-sm border border-yellow-400/30 rounded-lg p-2 text-sm text-yellow-300">
            <div className="flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <span>Some abnormal readings detected and filtered for accuracy</span>
            </div>
          </div>
        )}
        
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 5, right: 30, left: 20, bottom: 25 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis 
                dataKey="time" 
                tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12 }}
                tickLine={{ stroke: 'rgba(255,255,255,0.3)' }}
                axisLine={{ stroke: 'rgba(255,255,255,0.3)' }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis 
                tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12 }}
                tickLine={{ stroke: 'rgba(255,255,255,0.3)' }}
                axisLine={{ stroke: 'rgba(255,255,255,0.3)' }}
                domain={['auto', 'auto']}
                label={{ 
                  value: title + ' (' + unit + ')', 
                  angle: -90, 
                  position: 'insideLeft',
                  style: { fill: 'rgba(255,255,255,0.7)', fontSize: 12 } 
                }}
              />
              <Tooltip
                contentStyle={{ 
                  backgroundColor: 'rgba(0,0,0,0.8)', 
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '8px',
                  color: 'white'
                }}
                labelStyle={{ fontWeight: 'bold' }}
                itemStyle={{ color: color }}
                formatter={(value) => [`${value} ${unit}`, title]}
              />
              <Line 
                type="monotone" 
                dataKey="value" 
                stroke={color}
                strokeWidth={2}
                dot={{ fill: color, strokeWidth: 1 }}
                activeDot={{ r: 6, stroke: 'white', strokeWidth: 2 }}
                connectNulls={false}  // Don't connect across null values
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };
  
  if (error) {
    return (
      <Alert variant="destructive" className="bg-red-500/20 border border-red-400/30 text-white">
        <AlertTitle className="font-semibold">Error Loading ThingSpeak Data</AlertTitle>
        <AlertDescription className="mt-2">
          {error}
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchData} 
            className="ml-4 mt-2 bg-white/10 hover:bg-white/20 text-white border-white/30"
          >
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  
  return (
    <Card className="bg-white/10 backdrop-blur-md border border-white/20 shadow-xl hover:bg-white/15 hover:border-white/30 hover:shadow-2xl transition-all duration-500 ease-in-out transform hover:scale-[1.01] group">
      <CardHeader className="p-4 sm:p-6">
        <div className="flex justify-between items-center">
          <div>
            <CardTitle className="flex items-center gap-2 sm:gap-3 text-lg sm:text-xl text-white">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400">
                <path d="M10 2h4c.5 0 1 .2 1.4.6.4.4.6.9.6 1.4v16c0 .5-.2 1-.6 1.4-.4.4-.9.6-1.4.6h-4c-.5 0-1-.2-1.4-.6-.4-.4-.6-.9-.6-1.4V4c0-.5.2-1 .6-1.4C9 2.2 9.5 2 10 2Z" />
                <path d="M14 14.25A4 4 0 0 0 17.25 11" />
                <path d="M14 10.25A8 8 0 0 0 21.25 3" />
              </svg>
              <span className="drop-shadow-[1px_1px_2px_rgba(0,0,0,0.8)]">ThingSpeak Sensor Data</span>
            </CardTitle>
            <CardDescription className="text-white/80 mt-1 drop-shadow-[1px_1px_2px_rgba(0,0,0,0.6)]">
              Live environmental sensor readings from IoT devices
            </CardDescription>
          </div>
          
          <Button 
            variant="outline" 
            size="icon" 
            onClick={fetchData} 
            className="h-8 w-8 text-white bg-white/10 border-white/20 hover:bg-white/20 hover:border-white/40"
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      
      <CardContent className="px-4 pb-6 sm:px-6">
        <div className="bg-black/20 backdrop-blur-sm border border-white/10 rounded-lg p-4 mb-4">
          <div className="flex flex-wrap justify-between gap-4">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid grid-cols-4 bg-black/30 border border-white/10">
                <TabsTrigger value="temperature" className="data-[state=active]:bg-red-500/30 data-[state=active]:text-white text-white/70">
                  Temperature
                </TabsTrigger>
                <TabsTrigger value="humidity" className="data-[state=active]:bg-blue-500/30 data-[state=active]:text-white text-white/70">
                  Humidity
                </TabsTrigger>
                <TabsTrigger value="co2" className="data-[state=active]:bg-green-500/30 data-[state=active]:text-white text-white/70">
                  CO₂
                </TabsTrigger>
                <TabsTrigger value="co" className="data-[state=active]:bg-orange-500/30 data-[state=active]:text-white text-white/70">
                  CO
                </TabsTrigger>
              </TabsList>
            </Tabs>
            
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setTimeRange("hour")} 
                className={`text-white ${timeRange === 'hour' ? 'bg-white/30 border-white/50' : 'bg-black/30 border-white/10'}`}
              >
                1H
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setTimeRange("day")} 
                className={`text-white ${timeRange === 'day' ? 'bg-white/30 border-white/50' : 'bg-black/30 border-white/10'}`}
              >
                24H
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setTimeRange("week")} 
                className={`text-white ${timeRange === 'week' ? 'bg-white/30 border-white/50' : 'bg-black/30 border-white/10'}`}
              >
                7D
              </Button>
            </div>
          </div>
          
          <div className="mt-4">
            {loading && !data ? (
              <div className="flex justify-center items-center h-[300px]">
                <Loader2 size={48} className="animate-spin text-emerald-400" />
                <span className="ml-3 text-lg text-white/80">Loading sensor data...</span>
              </div>
            ) : (
              renderActiveChart()
            )}
          </div>
        </div>
        
        {/* Channel Info */}
        {data?.channel && (
          <div className="text-xs text-white/50 flex flex-wrap justify-between items-center">
            <div className="flex items-center">
              <span>Channel: {data.channel.name} (ID: {data.channel.id})</span>
              <span className="ml-2 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-400/30 text-emerald-300">Data Validated</span>
            </div>
            <div>Last updated: {new Date().toLocaleString()}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}