# SehatSetu — Low-Cost Telehealth Solution for Villages

> **Tagline:** Healthcare, closer to home.  
> **Domain:** Telehealth / Healthcare Technology  
> **SDG Mapping:** SDG 3 – Good Health and Well-being  
> **Project Type:** Final Year B.Tech Computer Science / Information Technology Project  

---

## 1. Project Title
**SEHATSETU: A LOW-COST TELEHEALTH SOLUTION FOR VILLAGES AND UNDERSERVED COMMUNITIES**

---

## 2. Project Overview
SehatSetu is an affordable, WebRTC-powered telemedicine web platform created to bridge the healthcare gap between rural patients and medical professionals. Designed specifically with rural bandwidth and infrastructure constraints in mind, SehatSetu facilitates real-time audio/video consultations, online appointment scheduling, digital prescriptions, and patient health record tracking without requiring expensive proprietary hardware or third-party paid video software.

---

## 3. Problem Statement
Over 70% of India's population resides in rural areas, yet over 80% of medical specialists practice in urban centres. Patients in remote villages face severe challenges:
- **Long Travel Distances:** Hours of travel to reach district hospitals.
- **High Opportunity & Transport Costs:** Daily wage loss combined with travel expenses.
- **Delayed Diagnosis:** Preventive care is frequently neglected due to accessibility barriers.
- **Limited Connectivity:** Traditional video consultation applications fail over unstable rural 2G/3G/4G networks.

---

## 4. Proposed Solution
SehatSetu provides a lightweight, cloud-ready web application featuring:
1. **Peer-to-Peer WebRTC Video/Audio Consultations:** Direct encrypted media streams between patient and doctor.
2. **Bandwidth Awareness:** Real-time network quality indicators (`GOOD`, `MODERATE`, `POOR`) with audio priority support.
3. **Role-Based Portals:** Dedicated, accessible dashboards for Patients, Doctors, and Administrators.
4. **Complete Consultation Workflow:** Appointment booking $\rightarrow$ Confirmation $\rightarrow$ Real-time Call $\rightarrow$ Digital Prescription & EHR Generation.

---

## 5. Objectives
- Establish real-time video/audio tele-consultations using browser-native WebRTC APIs.
- Provide end-to-end appointment scheduling and electronic medical record management.
- Ensure ultra-low latency signaling via Socket.IO.
- Design an intuitive, accessible user interface optimized for varying digital literacy levels.
- Align with United Nations Sustainable Development Goal 3 (Good Health and Well-being).

---

## 6. Target Users
1. **Rural Patients:** Individuals seeking accessible primary healthcare advice and follow-up consultations.
2. **Healthcare Professionals / Doctors:** Physicians offering remote diagnoses, digital prescriptions, and triage.
3. **System Administrators:** Operational staff overseeing doctor verification, patient counts, and system analytics.

---

## 7. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, React Router v6, CSS Custom Properties, Lucide React Icons |
| **Backend** | Node.js, Express.js |
| **Realtime & Signaling** | Socket.IO (Signaling), WebRTC (`RTCPeerConnection`, `getUserMedia`) |
| **Database** | MongoDB, Mongoose ORM |
| **Security** | JWT (JSON Web Tokens), bcryptjs password hashing, CORS, HTTP-only practices |
| **ICE Servers** | Google Public STUN (`stun:stun.l.google.com:19302`), Configurable TURN |

---

## 8. System Architecture

```
                                  +---------------------+
                                  |    Rural Patient    |
                                  +----------+----------+
                                             |
                                    HTTPS / WebRTC Media
                                             |
                                  +----------v----------+
                                  |   Doctor Specialist |
                                  +----------+----------+
                                             |
                                     REST API / Socket.IO
                                             |
                                  +----------v----------+
                                  |   Express Backend   |
                                  +----------+----------+
                                             |
                                    Mongoose Connection
                                             |
                                  +----------v----------+
                                  |   MongoDB Database  |
                                  +---------------------+
```

---

## 9. WebRTC Architecture & Signaling Flow

```
Patient Client                  Socket.IO Signaling Server                 Doctor Client
     |                                      |                                    |
     | ------------ join-room ------------> | <------------ join-room -----------|
     | <----------- user-joined ------------|                                    |
     |                                      |                                    |
     | --- createOffer() & setLocal() ----> |                                    |
     | ------------ offer ----------------> | ------------ offer --------------> |
     |                                      |                                    |
     |                                      | <--- setRemote() & createAnswer() -|
     | <----------- answer ---------------- | <----------- answer -------------- |
     | --- setRemoteDescription() --------> |                                    |
     |                                      |                                    |
     | <======== ICE Candidate Exchange (Signaling Server Relay) ===============> |
     |                                      |                                    |
     +=================== Direct Encrypted P2P Media Stream =====================+
```

---

## 10. Cloud Architecture Readiness
SehatSetu is designed using a decoupled 3-tier architecture ready for cloud deployment:
- **Frontend Hosting:** Vercel / Netlify / AWS Amplify (Static SPA distribution).
- **Backend API & WebSockets:** AWS Elastic Beanstalk / Render / Railway (Node.js container).
- **Database:** MongoDB Atlas (Managed Cloud Database with auto-scaling).
- **TURN Relay:** Coturn hosted on AWS EC2 or Xirsys for NAT traversal in restricted networks.

---

## 11. Database Schema Design

### `User`
- `name` (String), `email` (String, Unique), `password` (Hashed), `role` (`patient` | `doctor` | `admin`)

### `Patient`
- `user` (Ref: User), `patientId` (String), `age` (Number), `gender` (String), `location` (String), `bloodGroup` (String), `allergies` ([String]), `existingConditions` ([String]), `currentMedications` ([String]), `emergencyContact` (Object)

### `Doctor`
- `user` (Ref: User), `specialization` (String), `experience` (Number), `location` (String), `about` (String), `availability` (Object), `consultationType` ([String]), `rating` (Number)

### `Appointment`
- `patient` (Ref: User), `doctor` (Ref: User), `doctorProfile` (Ref: Doctor), `date` (Date), `time` (String), `reason` (String), `status` (`pending` | `confirmed` | `completed` | `cancelled`), `roomId` (String)

### `Consultation`
- `appointment` (Ref: Appointment), `doctor` (Ref: User), `patient` (Ref: User), `symptoms` (String), `diagnosis` (String), `notes` (String), `prescription` ([`medicine`, `dosage`, `frequency`, `duration`, `instructions`]), `followUpDate` (Date)

### `MedicalRecord`
- `patient` (Ref: User), `doctor` (Ref: User), `consultation` (Ref: Consultation), `appointment` (Ref: Appointment), `date` (Date), `diagnosis` (String), `symptoms` (String), `notes` (String), `prescription` (Array), `followUpDate` (Date)

---

## 12. Key Features Implemented (MVP)
- [x] **Polished Healthcare Landing Page** with problem overview, security info, and SDG 3 mapping.
- [x] **JWT Authentication & Role Control:** Login/Register flows for Patients, Doctors, and Admins.
- [x] **Patient Portal:** Interactive dashboard, medical history summary, upcoming appointments.
- [x] **Doctor Discovery Directory:** Real-time search by doctor name and filtering by specialization.
- [x] **Appointment Booking Engine:** Date selection, slot generation, appointment status tracking.
- [x] **Doctor Dashboard:** Appointment queue management, appointment confirmation & launch.
- [x] **Real-time WebRTC Consultation Room:** Low-latency video call with mic toggle, camera toggle, and end call controls.
- [x] **Network Quality Monitor:** Dynamic latency tracking (GOOD, MODERATE, POOR) based on WebRTC peer connection statistics.
- [x] **In-Call Doctor Notes & EHR Generator:** Form to input symptoms, diagnosis, structured prescriptions, and follow-up dates.
- [x] **Patient Medical Record Timeline:** Automatic generation of digital health records accessible by the patient post-consultation.
- [x] **Admin Analytics Dashboard:** System-wide metrics tracking total patients, doctors, appointments, and consultations.

---

## 13. Installation

### Prerequisites
- Node.js (v18 or higher)
- npm (v9 or higher)
- MongoDB (Local instance or MongoDB Atlas Connection String)

### Clone & Setup
```bash
# Navigate to project root
cd sehatsetu

# Install root dependencies
npm install

# Install client dependencies
npm install --prefix client

# Install server dependencies
npm install --prefix server
```

---

## 14. Environment Setup

Copy `.env.example` to `.env` in the root directory:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
JWT_SECRET=sehatsetu-dev-secret-change-in-production
MONGODB_URI=mongodb://localhost:27017/sehatsetu
STUN_SERVER=stun:stun.l.google.com:19302
TURN_SERVER=
TURN_USERNAME=
TURN_PASSWORD=
SEED_DB=true
```

---

## 15. Running the Application

### Option A: Concurrent Running (Recommended)
```bash
npm run dev
```

### Option B: Separate Terminals

**Terminal 1 (Backend Server):**
```bash
npm run server
```

**Terminal 2 (Frontend Client):**
```bash
npm run client
```

Access Client: `http://localhost:5173`  
Access API: `http://localhost:5000`

---

## 16. Demo Credentials (Development Only)

When `SEED_DB=true` is set in `.env`, the database automatically populates these demo accounts on startup:

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Patient** | `patient@sehatsetu.demo` | `password` | Demo patient Priya Sharma (PAT-1001), Rampur Village |
| **Doctor** | `doctor@sehatsetu.demo` | `password` | Dr. Ananya Rao (General Physician, 8 Yrs Exp) |
| **Admin** | `admin@sehatsetu.demo` | `password` | Administrative Account |

---

## 17. Testing WebRTC Peer-to-Peer Call

To test real-time video/audio consultation on a single computer:

1. Open **Browser Window 1** (or Chrome standard window) $\rightarrow$ Login as **Doctor** (`doctor@sehatsetu.demo`).
2. Open **Browser Window 2** (or Incognito / Firefox window) $\rightarrow$ Login as **Patient** (`patient@sehatsetu.demo`).
3. As **Patient**: Go to *Find a Doctor* $\rightarrow$ Select *Dr. Ananya Rao* $\rightarrow$ Click *Book Appointment*.
4. Select today's date & a time slot $\rightarrow$ Click *Confirm Booking*.
5. As **Doctor**: Go to *Doctor Dashboard* $\rightarrow$ Find the pending appointment $\rightarrow$ Click **Confirm**.
6. As **Doctor**: Click **Start Consultation** (joins `/consultation/room_...`).
7. As **Patient**: Go to *My Appointments* $\rightarrow$ Click **Join Consultation**.
8. **Result:** Real-time WebRTC audio/video feeds establish between the two windows!
9. As **Doctor**: Fill out symptoms, diagnosis, and prescription in the notes panel $\rightarrow$ Click **Save Consultation**.
10. As **Patient**: Go to *Medical Records* $\rightarrow$ Observe the newly generated digital health record!

---

## 18. Security Architecture
- **Password Hashing:** Passwords hashed with `bcryptjs` (10 rounds).
- **Token Authorization:** Stateless JWT tokens verified via Express auth middleware.
- **Data Protection:** Access control limits patient medical records strictly to the patient and consulting doctor.
- **Media Privacy:** WebRTC media streams are peer-to-peer encrypted (DTLS-SRTP).

---

## 19. Rural Connectivity Considerations
- **Low-Bandwidth Optimized UI:** Built using lightweight native CSS custom properties without bulky heavy design frameworks.
- **Connection Monitoring:** WebRTC RTT and packet loss stats actively drive connection state indicators (`GOOD` / `MODERATE` / `POOR`).
- **Media Fallback Capability:** Designed for grace under poor network conditions (video stream can be muted to prioritize audio bandwidth).

---

## 20. UN SDG 3 Mapping
SehatSetu directly addresses **Sustainable Development Goal 3: Good Health and Well-Being**, specifically:
- **Target 3.8:** Achieve universal health coverage, including financial risk protection and access to quality essential healthcare services.
- **Target 3.c:** Increase health financing and the recruitment, development, training, and retention of the health workforce in developing countries.

---

## 21. Current Implementation Status (Review 2 Ready)
- **Completion Level:** ~100% Core MVP Working.
- **Demonstrable Modules:** Landing Page, Authentication, Patient Portal, Doctor Directory, Appointment Engine, WebRTC Video Room, Doctor Notes & Prescription Generator, Medical Records Timeline, Admin Portal.

---

## 22. Future Scope
- **Offline-First Store & Forward:** Asynchronous video/photo uploads when live network drops.
- **AI Triage Assistant:** Symptom checking bot prior to doctor connection.
- **IoT Vitals Integration:** Bluetooth pulse oximeter & BP monitor data streaming into consultation room.
- **Multi-language Translation:** Support for local regional languages (Kannada, Hindi, Telugu, etc.).

---

## 23. Limitations
- Single STUN fallback; requires production TURN server configuration for extreme symmetric NAT environments.
- Simulated browser media stream when testing dual roles on a single machine without dual webcams.
