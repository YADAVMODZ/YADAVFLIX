
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// PostgreSQL connection
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    })
  : null;

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "YADAVFLIX API is running"
  });
});

// Database health check
app.get("/api/health", async (req, res) => {
  try {
    if (!pool) {
      return res.status(503).json({
        success: false,
        database: "Not configured yet"
      });
    }

    await pool.query("SELECT NOW()");

    res.json({
      success: true,
      database: "Connected"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      database: "Connection failed"
    });
  }
});

// Automatic movie catalogue
app.get("/api/movies", async (req, res) => {
  try {
    const category = req.query.category || "popular";

    const allowedCategories = [
      "popular",
      "now_playing",
      "top_rated",
      "upcoming"
    ];

    if (!allowedCategories.includes(category)) {
      return res.status(400).json({
        error: "Invalid movie category"
      });
    }

    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        error: "Movie API is not configured yet"
      });
    }

    const url = new URL(
      `https://api.themoviedb.org/3/movie/${category}`
    );

    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("language", "en-US");
    url.searchParams.set("page", "1");

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Movie provider request failed");
    }

    const data = await response.json();

    const movies = (data.results || []).map(movie => ({
      id: movie.id,
      title: movie.title,
      overview: movie.overview,
      poster: movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : null,
      backdrop: movie.backdrop_path
        ? `https://image.tmdb.org/t/p/original${movie.backdrop_path}`
        : null,
      rating: movie.vote_average,
      release_date: movie.release_date,
      language: movie.original_language
    }));

    res.json({
      success: true,
      results: movies
    });

  } catch (error) {
    console.error("Movie API error:", error.message);

    res.status(502).json({
      error: "Unable to load movies right now"
    });
  }
});

app.listen(PORT, () => {
  console.log(`YADAVFLIX server running on port ${PORT}`);
});
