import { useEffect, useState } from "react";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { useAuth } from "@/hooks/useAuth";
import { SensorDataProvider } from "@/hooks/useSensorData";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card"; // optional, for styling with shadcn
import { Separator } from "@/components/ui/separator";

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  // 🔹 ThingSpeak sensor data states
  const [data, setData] = useState<any>(null);
  const [status, setStatus] = useState("Loading...");

  // 🔹 Your ThingSpeak Channel Details
  const channelID = "3111993"; // <-- replace
  const readAPIKey = "FWZVQI3THXH3CZH7"; // <-- replace
  const apiURL = `https://api.thingspeak.com/channels/${channelID}/feeds.json?api_key=${readAPIKey}&results=1`;

  // ✅ Authentication redirect
  useEffect(() => {
    if (!loading && !user) {
      setTimeout(() => {
        navigate("/auth");
      }, 100);
    }
  }, [user, loading, navigate]);

  // ✅ Fetch IoT Data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(apiURL);
        const json = await res.json();
        const feed = json.feeds?.[0];

        if (!feed) {
          setStatus("No data available yet.");
          return;
        }

        const temperature = parseFloat(feed.field1);
        const humidity = parseFloat(feed.field2);
        const co2 = parseFloat(feed.field3);
        const co = parseFloat(feed.field4);

        setData({ temperature, humidity, co2, co });

        if (temperature > 50 || co > 300) {
          setStatus("🔥 Fire risk detected!");
        } else {
          setStatus("✅ Safe");
        }
      } catch (err) {
        setStatus("Error fetching data.");
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 2000); // refresh every 10s
    return () => clearInterval(interval);
  }, [apiURL]);

  // ✅ Loading UI
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // ✅ Auth protection
  if (!user) return null;

  // ✅ Final UI
  return (
    <SensorDataProvider>
      <div className="min-h-screen p-6 bg-gray-50">
        <h1 className="text-3xl font-bold text-center mb-6">
          🔥 Smart Fire Risk Detection Dashboard
        </h1>

        {/* ThingSpeak Live Data Card */}
        <div className="flex justify-center mb-8">
          <Card className="p-6 w-full max-w-md text-lg shadow-md">
            {data ? (
              <div className="space-y-2">
                <p>🌡️ <b>Temperature:</b> {data.temperature} °C</p>
                <p>💧 <b>Humidity:</b> {data.humidity} %</p>
                <p>☁️ <b>CO₂:</b> {data.co2}</p>
                <p>🔥 <b>CO / H₂:</b> {data.co}</p>
                <Separator className="my-3" />
                <p
                  className={`text-center font-semibold ${
                    status.includes("🔥") ? "text-red-600" : "text-green-600"
                  }`}
                >
                  {status}
                </p>
              </div>
            ) : (
              <p className="text-center">{status}</p>
            )}
          </Card>
        </div>

        {/* Existing Dashboard content */}
        <Dashboard />
      </div>
    </SensorDataProvider>
  );
};

export default Index;
