import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../utils/api";

export default function ApplyPage() {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/applications", {
        amountRequested: Number(amount),
      });
      navigate(`/applications/${data.application.id}`);
    } catch {
      setError("Failed to submit application");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <form
        onSubmit={handleSubmit}
        className="bg-zinc-900 p-8 rounded-xl w-full max-w-sm space-y-4 border border-zinc-800"
      >
        <h1 className="text-xl font-semibold">Apply for a loan</h1>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <input
          type="number"
          placeholder="Amount requested"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-full bg-zinc-800 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button className="w-full bg-indigo-600 hover:bg-indigo-500 transition rounded-lg py-2 font-medium">
          Submit application
        </button>
      </form>
    </div>
  );
}