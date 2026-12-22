# ⚡ Pulse Tech News

A modern, mobile-friendly,  vibe-coded technology news dashboard that brings the latest updates from the worlds of Artificial Intelligence, startups, technology, and software development into one place.

## 🌟 Features

- **Live Tech News:** Fetches the latest news from multiple reputable RSS feeds.
- **AI & Agents:** Stay updated with artificial intelligence and AI agent developments.
- **Category Filtering:** Browse news by AI, Startups, Big Tech, Dev & Hacker News, and Security.
- **Smart Search:** Search articles by title, summary, or news source.
- **News Images:** Automatically extracts article images from RSS feeds and article metadata.
- **Dark & Light Mode:** Switch between themes for a comfortable reading experience.
- **Responsive Design:** Optimized for desktop, tablet, and mobile devices.
- **Load More:** Explore additional news articles.
- **Automatic Caching:** Uses server-side caching to reduce repeated RSS requests.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Backend server and API |
| RSS Parser | Fetching news from RSS feeds |

## 📰 News Sources

Pulse Tech News collects updates from sources including:

- TechCrunch
- The Verge
- Ars Technica
- MIT Technology Review
- VentureBeat
- Wired
- Hacker News
- Sifted
- Google News

## 📂 Project Structure

```text
pulse-tech-news/
│
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
│
├── server.js
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js (version 18 or later)
- npm
- Git (optional)

### 1. Clone the repository

```bash
git clone https://github.com/codebyrks/pulse-tech-news.git
```

### 2. Navigate to the project directory

```bash
cd pulse-tech-news
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm start
```

### 5. Open in your browser

Visit:

```text
http://localhost:3000
```

## 🔌 API Endpoints

| Endpoint | Description |
|---|---|
| `/api/health` | Checks server health |
| `/api/sources` | Returns available news sources and categories |
| `/api/news` | Fetches the latest news articles |
| `/api/news?category=ai` | Filters news by category |
| `/api/news?q=openai` | Searches news articles |
| `/api/news?refresh=1` | Forces a fresh news fetch |

## 📱 Responsive Design

Pulse Tech News is designed to provide a smooth reading experience across different screen sizes, including desktops, tablets, and smartphones.

## 🌐 Deployment

The application can be deployed using Node.js-compatible hosting platforms such as [Render](https://render.com/).

## 🔮 Future Improvements

- Personalized news recommendations.
- Bookmark and save articles.
- User authentication.
- More news categories and sources.
- Improved article summarization using AI.
- Personalized daily news digest.

## 👨‍💻 Author

GitHub: [@codebyrks](https://github.com/codebyrks)

---

⭐ If you find this project useful, consider giving it a star!

**Pulse Tech News — Stay informed. Stay ahead.** ⚡