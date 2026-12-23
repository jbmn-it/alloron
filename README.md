# alloron
Needs Node.js 18+ and MongoDB (local or Atlas).

1. `cd backend && cp .env.example .env` (edit it), then `npm install && npm start`
2. `cd frontend && cp .env.local.example .env.local` (add your bKash/Nagad numbers), then `npm install && npm run dev`
3. Open http://localhost:3000. Register a seller and add products; register a customer and order;
   log in with the admin email from `.env` to approve the payment.

Payments are checked by hand: the customer sends money and submits the TrxID, the admin matches it.
