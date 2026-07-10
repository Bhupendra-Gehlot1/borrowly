import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../utils/api";

interface Application {
  id: string;
  status: string;
  amountRequested: string;
  createdAt: string;
}

export default function HistoryPage() {
  const [applications, setApplications] = useState<Application[]>([]);

  useEffect(() => {
    api.get("/applications").then(({ data }) => setApplications(data.applications));
  }, []);

  return (
    <div className="max-w-2xl mx-auto p-8 space-y-4">
      <h1 className="text-2xl font-semibold">Loan History</h1>
      {applications.map((app) => (
        <Link
          key={app.id}
          to={`/applications/${app.id}`}
          className="block bg-zinc-900 border border-zinc-800 rounded-lg p-4 hover:border-indigo-500 transition"
        >
          <p className="font-medium">${app.amountRequested}</p>
          <p className="text-sm text-zinc-400">
            {app.status} - {new Date(app.createdAt).toLocaleDateString()}
          </p>
        </Link>
      ))}
    </div>
  );
}