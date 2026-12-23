<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0C45B0,100:7A3E26&height=220&section=header&text=RenewRoute%20Server&fontSize=52&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Smart%20Waste%20Collection%20%26%20Recycling%20Platform&descAlignY=60&descSize=18" width="100%" alt="RenewRoute Server" />

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=21&duration=2800&pause=900&color=0C45B0&center=true&vCenter=true&width=700&lines=Role-based+REST+API+with+JWT+%2B+JWKS;Server-verified+SSLCommerz+payments;Strict+request+workflow+engine;Live+analytics+with+MongoDB+aggregation;Gemini+AI+assistant%2C+key+kept+server-side" alt="Key features" />

<br/>

[![Live API](https://img.shields.io/badge/🚀_Live_API-Visit-0C45B0?style=for-the-badge)](https://my-renew-route-server.vercel.app/)
[![Live Website](https://img.shields.io/badge/🌐_Live_Website-Visit-7A3E26?style=for-the-badge)](https://my-renew-route-app.vercel.app/)
[![Client Repo](https://img.shields.io/badge/Client_Repo-GitHub-2B211C?style=for-the-badge&logo=github)](https://github.com/Partho-Mukherjee2003/my-renew-route-app)

![Node.js](https://img.shields.io/badge/Node.js-ESM-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=flat-square&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-Better_Auth_JWT-000000?style=flat-square&logo=jsonwebtokens&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google_Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel)

**[Overview](#-overview)** •
**[Strengths](#-engineering-highlights)** •
**[Tech Stack](#-tech-stack)** •
**[Architecture](#-architecture)** •
**[Workflow](#-request-workflow)** •
**[Payments](#-payment-flow)** •
**[API](#-api-reference)** •
**[Setup](#-run-locally)**

</div>

---

## 🎯 Overview

**RenewRoute** connects households and businesses with waste collection teams, from pickup request to recycling record.

| Step | Who | What happens |
|:---:|---|---|
| 1 | 🏠 Customer | Requests a waste pickup |
| 2 | 🛡️ Admin | Approves the request and assigns an operator |
| 3 | 🚛 Operator | Schedules, collects and weighs the waste |
| 4 | 💳 Customer | Pays online |
| 5 | ♻️ Operator | Records how much was recycled |

This repository is the **backend API**. It owns every rule that matters: permissions, status changes, pricing, payment verification and analytics. The frontend is a separate [Next.js app](https://github.com/Partho-Mukherjee2003/my-renew-route-app).

---

## ✨ Engineering Highlights

| Problem | How RenewRoute solves it |
|---|---|
| 💰 A client could tamper with the price | Fee is calculated **only on the server**: Σ (actual kg × saved price per kg) |
| 🧾 A fake "payment success" page | Marked `PAID` only after **server-side gateway validation** |
| 🔁 Double payments | Unique transaction IDs and duplicate successful payments blocked, with safe retry |
| 🚦 Skipped or invalid status changes | **Strict workflow** rejects illegal transitions |
| 🕰️ Price changes rewriting history | Category name and price are **snapshotted** into each request |
| 🕵️ Users reaching other people's data | **Role middleware** plus **resource-ownership checks** |
| ⚖️ Inconsistent recycling data | Recyclable + non-recyclable **must equal** collected weight |
| 🗑️ Deleting records still in use | **Delete guards**: deactivate instead |

### 👥 Features by Role

<details open>
<summary><b>🏠 Customer</b></summary>

- Create pickup requests with future dates and valid time slots
- Search, filter, sort and paginate own requests
- Cancel before collection
- Pay online, retry failed payments and view payment history
- Receive notifications and write reviews

</details>

<details>
<summary><b>🚛 Operator</b></summary>

- See assigned requests only
- Confirm or update schedules
- Record collection and actual weight
- Record recycling after payment
- Track performance on a dashboard

</details>

<details>
<summary><b>🛡️ Admin</b></summary>

- Manage categories, service areas, operators and recycling centers
- Approve (and assign), reject or cancel requests
- View analytics: revenue, waste by category, area and recycling-center performance

</details>

---

## 🧰 Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=nodejs,js,express,mongodb,vercel" alt="Node.js, JavaScript, Express, MongoDB, Vercel" />

</div>

| Layer | Technology | Role in this project |
|---|---|---|
| Runtime | Node.js (ES modules) | Server runtime |
| Framework | Express.js | REST API and middleware, CORS locked to the client URL |
| Database | MongoDB + Mongoose | Models and aggregation pipelines |
| Authentication | Better Auth JWT | Signature and expiry verified through JWKS |
| Payment | SSLCommerz (sandbox) | Session, callbacks and server-side validation |
| AI | Google Gemini API | Assistant grounded in live categories and prices |
| Deployment | Vercel Serverless | `api/index.js` entry point |

---

## 🧩 Architecture

```mermaid
flowchart LR
    U(["👤 Users"]) --> C["Next.js Client<br/>Better Auth"]
    C -- "Bearer JWT" --> S["⚡ Express API<br/>Vercel Serverless"]
    S -. "fetch JWKS" .-> C
    S --> DB[("MongoDB")]
    S <--> P["💳 SSLCommerz"]
    S <--> AI["🤖 Gemini API"]
```

---

## 🔄 Request Workflow

```mermaid
stateDiagram-v2
    [*] --> REQUESTED
    REQUESTED --> APPROVED: Admin approves
    REQUESTED --> REJECTED: Admin rejects
    APPROVED --> SCHEDULED: Operator schedules
    SCHEDULED --> COLLECTED: Waste weighed
    COLLECTED --> AWAITING_PAYMENT: Fee calculated
    AWAITING_PAYMENT --> PAID: Gateway verified
    PAID --> COMPLETED: Recycling recorded
    REQUESTED --> CANCELLED
    APPROVED --> CANCELLED
    SCHEDULED --> CANCELLED
    COMPLETED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

Payment status is tracked separately: `UNPAID → PENDING → PAID / FAILED`.

---

## 💳 Payment Flow

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer
    participant S as RenewRoute API
    participant DB as MongoDB
    participant G as SSLCommerz
    C->>S: POST /api/payments/initiate
    S->>DB: Save PENDING payment with unique transaction ID
    S->>G: Create session with server-calculated amount
    G-->>S: Gateway URL
    S-->>C: Redirect to gateway
    C->>G: Complete payment
    G->>S: Success callback
    S->>G: Validate transaction
    G-->>S: Validation result
    S->>DB: Mark PAID only if valid
```

---

## 🔐 Security

- ✅ Every protected route verifies the JWT, then checks role and active status
- ✅ Public sign-up creates **Customer** accounts only (`input: false` on role)
- ✅ Only Admin can create Operators
- ✅ Users cannot change their own role or status
- ✅ Deactivated operators are blocked, even with a valid token
- ✅ Input validation: required fields, email format, password length, positive weights, active categories and areas
- ✅ Secrets live only in environment variables

---

## 📊 Analytics and AI

**Dashboards** for all three roles are built from real data using `$match`, `$group`, `$unwind`, `$lookup`-style joins and date grouping: monthly requests and revenue, waste by category, recycled vs non-recycled totals, area and recycling-center performance, and status distribution.

**AI assistant** (`POST /api/ai/chat`) builds its system instruction from the live active categories and prices, passes conversation history, is instructed never to invent records or statistics, and returns a clean error if the provider fails.

---

## 🔌 API Reference

<details>
<summary><b>🌍 Public</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API status |
| GET | `/api/categories` | Active waste categories |
| GET | `/api/categories/:id` | Category details |
| GET | `/api/areas` | Active service areas |
| GET | `/api/reviews` | Customer reviews |
| POST | `/api/ai/chat` | Gemini AI assistant |

</details>

<details>
<summary><b>🏠 Customer</b> (JWT + customer role)</summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/customer/stats` | Dashboard statistics |
| POST | `/api/requests` | Create pickup request |
| GET | `/api/requests/my` | My requests (search, filter, sort, pagination) |
| GET | `/api/requests/my/:id` | Request details |
| PATCH | `/api/requests/my/:id/cancel` | Cancel before collection |
| GET | `/api/payments/my` | Payment history |
| POST | `/api/payments/initiate` | Start SSLCommerz payment |
| GET | `/api/notifications/my` | My notifications |
| POST | `/api/reviews` | Write a review |

</details>

<details>
<summary><b>🚛 Operator</b> (JWT + operator role)</summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/operator/stats` | Dashboard statistics and charts |
| GET | `/api/operator/requests` | Assigned requests only |
| GET | `/api/operator/requests/:id` | Assigned request details |
| PATCH | `/api/operator/requests/:id/schedule` | Confirm or update schedule |
| PATCH | `/api/operator/requests/:id/collect` | Record collection and weight |
| PATCH | `/api/operator/requests/:id/recycling` | Record recycling after payment |

</details>

<details>
<summary><b>🛡️ Admin</b> (JWT + admin role)</summary>

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/stats` | Dashboard statistics and charts |
| POST/GET/PATCH/DELETE | `/api/admin/categories` | Category management |
| POST/GET/PATCH/DELETE | `/api/admin/operators` | Operator management |
| POST/GET/PATCH/DELETE | `/api/admin/areas` | Service area management |
| POST/GET/PATCH/DELETE | `/api/admin/recycling-centers` | Recycling center management |
| GET | `/api/admin/requests` | All requests (search, filter, sort, pagination) |
| PATCH | `/api/admin/requests/:id/approve` | Approve and assign operator |
| PATCH | `/api/admin/requests/:id/reject` | Reject with reason |
| PATCH | `/api/admin/requests/:id/cancel` | Cancel before collection |

</details>

<details>
<summary><b>💳 Payment Callbacks</b></summary>

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/payments/success` | Success callback (server-verified) |
| POST | `/api/payments/fail` | Failure callback |
| POST | `/api/payments/cancel` | Cancellation callback |

</details>

---

## 🚀 Run Locally

```bash
git clone https://github.com/Partho-Mukherjee2003/my-renew-route-server.git
cd my-renew-route-server
npm install
npm run dev
```

Create a `.env` file:

```env
PORT=5000
MONGODB_URI=
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWD=
SSLCOMMERZ_BASE_URL=https://sandbox.sslcommerz.com
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

> Run the client with `NEXT_PUBLIC_API_URL` pointing to this server.

### 📁 Project Structure

```
my-renew-route-server/
├── index.js        # Models, JWT/role middleware, all API routes
├── api/
│   └── index.js    # Vercel serverless entry point
├── vercel.json     # Rewrites requests to the serverless entry
└── package.json
```

---

## 🧭 Roadmap

- [ ] Split `index.js` into models, routes, controllers and middleware
- [ ] Rate limiting and security headers
- [ ] SSLCommerz IPN listener
- [ ] Automated tests (Jest + Supertest)
- [ ] CI with GitHub Actions
- [ ] Swagger / OpenAPI documentation

---

## 👨‍💻 Author

<div align="center">

### Partho Mukherjee
CSE student at ISTT, Dhaka, building toward becoming a software engineer.

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github)](https://github.com/Partho-Mukherjee2003)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?style=for-the-badge)](https://www.linkedin.com/in/partho-mukherjee2005)
[![Portfolio](https://img.shields.io/badge/Portfolio-7A3E26?style=for-the-badge)](https://my-portfolio-website-orpin-eight.vercel.app/)

⭐ **If you like this project, give it a star!**

**RenewRoute**: waste today, resource tomorrow. ♻️

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:7A3E26,100:0C45B0&height=110&section=footer" width="100%" alt="" />

</div>
