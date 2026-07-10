import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../utils/api";

interface Offer {
  id: string;
  interestRate: string;
  amountOffered: string;
  status: string;
  lender: { name: string };
  payment: { idempotencyKey: string; status: string } | null;
}

interface Application {
  id: string;
  status: string;
  amountRequested: string;
  offers: Offer[];
}

export default function ApplicationStatusPage() {
  const { id } = useParams();
  const [application, setApplication] = useState<Application | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let stopped = false;
    let intervalId: ReturnType<typeof setInterval> = 0;

    const TERMINAL_STATUSES = [
      "OFFER_READY",
      "REJECTED",
      "OFFER_ACCEPTED",
      "COMPLETED",
    ];

    async function poll() {
      if (stopped) return; // extra guard - don't fetch if we've already stopped

      const { data } = await api.get(`/applications/${id}`);
      setApplication(data.application);

      if (TERMINAL_STATUSES.includes(data.application.status)) {
        stopped = true;
        clearInterval(intervalId);
      }
    }

    poll();
    intervalId = setInterval(poll, 2000);

    return () => {
      stopped = true;
      clearInterval(intervalId);
    };
  }, [id]);

  async function handleAccept(offerId: string) {
    setAccepting(true);
    try {
      await api.post(`/applications/${id}/offers/${offerId}/accept`);
      const { data } = await api.get(`/applications/${id}`);
      setApplication(data.application);
    } finally {
      setAccepting(false);
    }
  }

  async function handlePay(idempotencyKey: string) {
    await api.post("/payments/simulate", { idempotencyKey });
    setTimeout(async () => {
      const { data } = await api.get(`/applications/${id}`);
      setApplication(data.application);
    }, 1000);
  }

  if (!application) {
    return <div className="p-8 text-zinc-400">Loading...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto p-8 space-y-6">
      <h1 className="text-2xl font-semibold">
        Application {application.id.slice(0, 8)}
      </h1>
      <p className="text-zinc-400">
        Status: <span className="text-indigo-400">{application.status}</span>
      </p>

      {application.status === "PENDING" ||
      application.status === "UNDER_REVIEW" ? (
        <p className="text-zinc-500">
          Processing your application, please wait...
        </p>
      ) : null}

      {application.status === "REJECTED" && (
        <p className="text-red-400">Your application was not approved.</p>
      )}

      {application.offers.length > 0 && (
        <div className="space-y-3">
          {application.offers.map((offer) => (
            <div
              key={offer.id}
              className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex justify-between items-center"
            >
              <div>
                <p className="font-medium">{offer.lender.name}</p>
                <p className="text-sm text-zinc-400">
                  {offer.interestRate}% APR - ${offer.amountOffered}
                </p>
                <p className="text-xs text-zinc-500">{offer.status}</p>
              </div>
              {offer.status === "PENDING" &&
                application.status === "OFFER_READY" && (
                  <button
                    disabled={accepting}
                    onClick={() => handleAccept(offer.id)}
                    className="bg-indigo-600 hover:bg-indigo-500 transition rounded-lg px-4 py-2 text-sm font-medium"
                  >
                    Accept
                  </button>
                )}
            </div>
          ))}
        </div>
      )}

      {application.status === "OFFER_ACCEPTED" &&
        (() => {
          const acceptedOffer = application.offers.find(
            (o) => o.status === "ACCEPTED",
          );
          const payment = acceptedOffer?.payment;

          return (
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
              <p className="text-zinc-400">
                Offer accepted. Complete payment to finish.
              </p>
              <button
                onClick={() => payment && handlePay(payment.idempotencyKey)}
                className="bg-indigo-600 hover:bg-indigo-500 transition rounded-lg px-4 py-2 text-sm font-medium"
              >
                Pay now
              </button>
            </div>
          );
        })()}

      {application.status === "COMPLETED" && (
        <p className="text-green-400">Loan completed and paid out!</p>
      )}
    </div>
  );
}
