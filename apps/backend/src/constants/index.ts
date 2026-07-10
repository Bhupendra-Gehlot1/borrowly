export const COPIES = {
  userAlreadyExist: "Email Already Registered",
  missingAuth: "Missing or malformed auth header",
  invalidAccessToken: "Invalid or expired access token",
  invalidCredentials: "Invalid email and passowrd",
  invalidRefreshToken: "Invalid or expired refresh token",
  loggedOut: "logged out",
  applicationNotFound: "application not found",
  forbidden: "Forbidden",
  invalidApplicationId: "Invalid application id",
  invalidWebhookSecret: "Invalid Webhook secret",
  alreadyProcessed: "Already processed, ignoring",
  applicationRejected: "Application Rejected",
  missingApplicationAndOffer: "Missing Application Id or Offer Id!",
  offerNotFound: "Offer not found",
  paymentNotFound: "Payment not found",
  paymentProcessed: "Payment processed",
  paymentGatewayNotified: "Payment Gateway Notified",
  routeNotFound: "route not found!"
};

export const ACCESS_TOKEN_TTL = 60 * 15;
export const REFRESH_TOKEN_TTL = 60 * 60 * 24 * 7;

export const LENDER_NAMES = [
  "Swift Finance",
  "Apex Capital",
  "Nova Lending",
  "Horizon Credit",
];
