import { useEffect, useState } from 'react';
import mqtt from 'mqtt';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Thermometer, Gauge, Clock } from 'lucide-react';

const MQTT_CONFIG = {
  url: import.meta.env.VITE_MQTT_URL,
  topicTemp: import.meta.env.VITE_TOPIC_TEMP,
  topicPress: import.meta.env.VITE_TOPIC_PRESS,
};

interface ChartData {
  time: string;
  value: number;
  fullDate?: string;
}

interface StatusState {
  temp: number;
  press: number;
  lastUpdate: string;
}

const SmartHomeDashboard = () => {
  const [tempData, setTempData] = useState<ChartData[]>(() => {
    const saved = localStorage.getItem('temp_history');
    return saved ? JSON.parse(saved) : [];
  });

  const [pressData, setPressData] = useState<ChartData[]>(() => {
    const saved = localStorage.getItem('press_history');
    return saved ? JSON.parse(saved) : [];
  });

  const [currentStatus, setCurrentStatus] = useState<StatusState>({ 
    temp: 0, 
    press: 0, 
    lastUpdate: '--:--:--' 
  });

  useEffect(() => {
    if (!MQTT_CONFIG.url) return;

    const client = mqtt.connect(MQTT_CONFIG.url);

    client.on('connect', () => {
      console.log('SmartHome UA: Connected to Broker');
      if (MQTT_CONFIG.topicTemp) client.subscribe(MQTT_CONFIG.topicTemp);
      if (MQTT_CONFIG.topicPress) client.subscribe(MQTT_CONFIG.topicPress);
    });

    client.on('message', (topic, message) => {
      const numValue = parseFloat(message.toString());
      if (isNaN(numValue)) return;

      const now = new Date();
      const hourLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const fullTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (topic === MQTT_CONFIG.topicTemp) {
        if (numValue > 70) return;

        setCurrentStatus(prev => ({ ...prev, temp: numValue, lastUpdate: fullTime }));
        
        setTempData(prev => {
          const lastPoint = prev[prev.length - 1];
          const shouldAddPoint = !lastPoint || (now.getTime() - new Date(lastPoint.fullDate || 0).getTime() > 900000);

          if (shouldAddPoint) {
            const newPoint = { 
              time: hourLabel, 
              value: numValue, 
              fullDate: now.toISOString() 
            };
            const newHistory = [...prev.slice(-95), newPoint]; 
            localStorage.setItem('temp_history', JSON.stringify(newHistory));
            return newHistory;
          }
          return prev;
        });
      }

      if (topic === MQTT_CONFIG.topicPress) {
        if (numValue < 600 || numValue > 900) return;

        setCurrentStatus(prev => ({ ...prev, press: numValue, lastUpdate: fullTime }));
        
        setPressData(prev => {
          const lastPoint = prev[prev.length - 1];
          const shouldAddPoint = !lastPoint || (now.getTime() - new Date(lastPoint.fullDate || 0).getTime() > 900000);

          if (shouldAddPoint) {
            const newPoint = { time: hourLabel, value: numValue, fullDate: now.toISOString() };
            const newHistory = [...prev.slice(-95), newPoint];
            localStorage.setItem('press_history', JSON.stringify(newHistory));
            return newHistory;
          }
          return prev;
        });
      }
    });

    return () => {
      if (client) {
        console.log('Closing MQTT Connection');
        client.end();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-center mb-8 border-b border-slate-700 pb-4">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
            Smart Did House
          </h1>
          <div className="flex items-center gap-2 text-slate-400">
            <Clock size={18} />
            <span>Останнє оновлення: {currentStatus.lastUpdate}</span>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="bg-slate-800 rounded-3xl p-6 shadow-xl border border-slate-700 hover:border-orange-500/50 transition-colors">
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-orange-500/10 rounded-2xl text-orange-500">
                <Thermometer size={32} />
              </div>
              <span className="text-4xl font-black">{currentStatus.temp}°C</span>
            </div>
            <h3 className="text-slate-400 font-medium mb-6">Температура в кімнаті</h3>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={tempData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    
                    <XAxis 
                      dataKey="time" 
                      tick={{ fill: '#94a3b8', fontSize: 10 }} 
                      tickLine={false}
                      axisLine={false}
                      interval="preserveStartEnd"
                      minTickGap={40} 
                    />
                    
                    <YAxis 
                        tick={{ fill: '#94a3b8', fontSize: 12 }} 
                        tickLine={false}
                        axisLine={false}
                        unit="°C"
                        domain={[0, 70]} 
                    />
                    
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f1f5f9' }} />
                    <Area type="monotone" dataKey="value" stroke="#f97316" strokeWidth={3} fillOpacity={1} fill="url(#colorTemp)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-800 rounded-3xl p-6 shadow-xl border border-slate-700 hover:border-blue-500/50 transition-colors">
            <div className="flex justify-between items-start mb-4">
              <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-500">
                <Gauge size={32} />
              </div>
              <span className="text-4xl font-black">{currentStatus.press}</span>
            </div>
            <h3 className="text-slate-400 font-medium mb-2">Атмосферний тиск</h3>
            <span className="text-xs text-slate-500 mb-6 block">одиниця виміру: мм рт. ст.</span>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={pressData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorPress" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    
                    <XAxis 
                        dataKey="time" 
                        tick={{ fill: '#94a3b8', fontSize: 12 }} 
                        tickLine={false}
                        axisLine={false}
                        minTickGap={30}
                    />
                    
                    <YAxis 
                        tick={{ fill: '#94a3b8', fontSize: 12 }} 
                        tickLine={false}
                        axisLine={false}
                        domain={['auto', 'auto']}
                    />
                    
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f1f5f9' }} />
                    <Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorPress)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SmartHomeDashboard;