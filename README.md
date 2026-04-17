# 💑 OnlyFu — A Private Digital Space for Couples

> *“Stay connected. Feel closer. Create memories — together.”* ❤️

---

## 🌟 Overview

**OnlyFu** is a modern, interactive couple-focused web application designed to bring partners closer — emotionally, socially, and playfully — even when they are miles apart.

It creates a **private, secure, and engaging digital environment** where couples can:

* 💬 Chat in real-time
* 🎮 Play fun and meaningful games
* 🎡 Discover daily romantic activities
* 📅 Save and celebrate special moments
* 📞 (UI-ready) Experience voice & video interactions

Built with a focus on **beautiful UI, smooth UX, and emotional connection**, OnlyFu transforms everyday interactions into something magical.

---

## 🚀 Features

### 💬 Real-Time Chat

* Instant messaging with Firebase
* Media sharing (images/videos)
* Message actions:

  * Delete
  * Copy
  * Highlight ⭐
  * Pin 📌
* Read receipts ✔✔
* Smooth auto-scroll (WhatsApp-like experience)

---

### 💑 Partner Connection System

* Invite code-based secure pairing
* One-to-one private connection
* Persistent relationship (no rejoining required)

---

### 🎡 Daily Spin Wheel

* Generates **10 random romantic/fun tasks daily**
* Same tasks for both partners
* Encourages daily interaction and bonding

---

### 🎮 Games Hub

A collection of interactive couple games:

* Truth / Dare / Surprise ❤️
* Would You Rather 🤔
* Compatibility Quiz 🧠
* Rapid Fire ⚡
* Fun challenges & mini-games
  *(Designed for engagement, laughter, and deeper connection)*

---

### 📅 Moments (Romantic Calendar)

* Save important dates:

  * Anniversary
  * Birthdays
  * Custom memories
* Add notes to each moment
* Countdown to upcoming events ❤️
* Beautiful, romantic UI with animations

---

### 📞 Voice & Video Call (UI Ready)

* Call interface inspired by modern apps
* Incoming call screens
* Smooth transitions
  *(Backend integration can be added with WebRTC)*

---

### 🎨 Premium UI/UX

* Soft romantic gradients (purple/pink tones)
* Glassmorphism design
* Smooth animations & micro-interactions
* Magical effects (sparkles, glow, transitions)
* Fully responsive (mobile + desktop)

---

## 🛠️ Tech Stack

### Frontend

* ⚛️ React.js
* 🎨 CSS (custom + animations)
* 🔁 React Router

### Backend (Firebase)

* 🔐 Authentication (Email/Password)
* 🗄️ Firestore (real-time database)
* ☁️ Firebase Storage (media upload)

---

## 🧱 Architecture Overview

### Firestore Collections

#### 👤 `users`

```json
{
  "email": "user@example.com",
  "mode": "partner",
  "partnerId": "UID"
}
```

#### 💑 `couples`

```json
{
  "user1": "UID",
  "user2": "UID",
  "pinnedMessageId": "messageId"
}
```

#### 💬 `messages`

```json
{
  "coupleId": "id",
  "senderId": "UID",
  "text": "Hello ❤️",
  "mediaUrl": "",
  "type": "text | image | video",
  "timestamp": "...",
  "readBy": ["UID"]
}
```

#### 🎡 `dailyTasks`

```json
{
  "coupleId": "id",
  "date": "YYYY-MM-DD",
  "tasks": ["task1", "task2", "..."]
}
```

#### 📅 `moments`

```json
{
  "coupleId": "id",
  "title": "Anniversary",
  "date": "YYYY-MM-DD",
  "note": "Our special day ❤️"
}
```

---

## 📦 Installation & Setup

### 1️⃣ Clone the repository

```bash
git clone https://github.com/your-username/onlyfu.git
cd onlyfu
```

---

### 2️⃣ Install dependencies

```bash
npm install
```

---

### 3️⃣ Setup Firebase

Create a `.env` file:

```env
REACT_APP_FIREBASE_API_KEY=your_key
REACT_APP_FIREBASE_AUTH_DOMAIN=your_domain
REACT_APP_FIREBASE_PROJECT_ID=your_project_id
REACT_APP_FIREBASE_STORAGE_BUCKET=your_bucket
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=your_sender
REACT_APP_FIREBASE_APP_ID=your_app_id
```

---

### 4️⃣ Run the app

```bash
npm start
```

---

## 📱 Usage Flow

1. 🔐 Sign up / Login
2. 💑 Connect with partner using invite code
3. 🏠 Enter home dashboard
4. 💬 Start chatting
5. 🎮 Play games / spin wheel
6. 📅 Add and track special moments

---

## 🎯 Key Highlights

* ❤️ Built specifically for **couples**
* 🔐 Fully private and secure communication
* 🎨 Emotion-driven UI/UX design
* 🔄 Real-time synchronization
* 🎮 Fun + meaningful engagement features
* 📈 Scalable architecture using Firebase

---

## 🔮 Future Enhancements

* 🎥 Real video/voice calling (WebRTC)
* 🔔 Push notifications
* 🤖 AI-based suggestions & conversations
* 📸 Shared memory gallery
* 🎵 Music & playlist sharing
* 📍 Location sharing

---

## 🤝 Contributing

Contributions are welcome!
Feel free to fork, improve, and submit a pull request.

---

## 📜 License

This project is licensed under the MIT License.

---

## 💖 Final Note

OnlyFu is more than just an app —
it’s a **space where relationships grow, moments are cherished, and distance feels smaller.**

---

✨ *Made with passion to bring people closer.*
