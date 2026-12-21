
import { useEffect, useState } from "react";
import api from "./services/api";

interface HealthResponse {
  success: boolean;
  message: string;
  data: {
    api: string;
    database: string;
    timestamp: string;
  };
}

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<HealthResponse>("/health")
      .then((response) => {
        setHealth(response.data);
      })
      .catch(() => {
        setError("Không thể kết nối đến Backend hoặc Database.");
      });
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <section className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
        <div className="mb-6">
          <p className="text-sm font-semibold text-blue-600">
            VILLAGE MANAGEMENT SYSTEM
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Quản lý dân cư
          </h1>

          <p className="mt-2 text-slate-500">
            Hệ thống quản lý thông tin nhân khẩu và hộ gia đình.
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-5">
          <h2 className="font-semibold mb-4">
            Trạng thái hệ thống
          </h2>

          {health && (
            <div className="space-y-3">
              <p>
                API:{" "}
                <span className="font-semibold text-green-600">
                  {health.data.api}
                </span>
              </p>

              <p>
                PostgreSQL:{" "}
                <span className="font-semibold text-green-600">
                  {health.data.database}
                </span>
              </p>

              <p className="text-sm text-slate-500">
                Kiểm tra lúc:{" "}
                {new Date(health.data.timestamp).toLocaleString("vi-VN")}
              </p>
            </div>
          )}

          {error && (
            <p className="text-red-600">{error}</p>
          )}

          {!health && !error && (
            <p className="text-slate-500">
              Đang kiểm tra kết nối...
            </p>
          )}
        </div>

        <p className="mt-6 text-xs text-slate-400">
          Version 1.0.0 — Development Environment
        </p>
      </section>
    </main>
  );
}

export default App;
