// Elements
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");
const unitBtn = document.getElementById("unitBtn");
const themeBtn = document.getElementById("themeBtn");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("errorMsg");
const currentCard = document.getElementById("currentCard");
const forecastSection = document.getElementById("forecastSection");
const forecastEl = document.getElementById("forecast");
const recentEl = document.getElementById("recentSearches");


// State - saved in localStorage, STORES INFO SINCE RIGHT NOW THERE'S NO DATABASE
let unit = localStorage.getItem("unit") || "celsius";
let lastWeatherData = null;
let lastCity = null;
let recent = JSON.parse(localStorage.getItem("recent") || "[]");

// Weather code lookup
const weatherCodes = {
    0: { desc: "Clear Sky", emoji: "☀️", bg: "sunny" },
    1: { desc: "Mainly Clear", emoji: "🌤️", bg: "sunny" },
    2: { desc: "Partly Cloudy", emoji: "⛅", bg: "cloudy" },
    3: { desc: "Overcast", emoji: "☁️", bg: "cloudy" },
    45: { desc: "Foggy", emoji: "🌫️", bg: "cloudy" },
    48: { desc: "Foggy", emoji: "🌫️", bg: "cloudy" },
    51: { desc: "Light Drizzle", emoji: "🌧️", bg: "rainy" },
    61: { desc: "Light Rain", emoji: "🌧️", bg: "rainy" },
    63: { desc: "Moderate Rain", emoji: "🌧️", bg: "rainy" },
    65: { desc: "Heavy Rain", emoji: "⛈️", bg: "rainy" },
    71: { desc: "Light Snow", emoji: "❄️", bg: "cloudy" },
    80: { desc: "Rain Showers", emoji: "🌧️", bg: "rainy" },
    95: { desc: "Thunderstorm", emoji: "⛈️", bg: "rainy" },
};

// Helpers
const toF = (c) => Math.round((c * 9 / 5) + 32);
const formatTemp = (c) => unit === "celsius" ? `${Math.round(c)}°C` : `${toF(c)}°F`;
const formatDay = (dateStr) => new Date(dateStr).toLocaleDateString("en-US", { weekday: "short" });
const formatTime = (dateStr) => new Date(dateStr).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

const showError = (msg) => {
    errorEl.textContent = msg;
    errorEl.classList.remove("hidden");
    console.log("Error:", msg);
};
const hideError = () => errorEl.classList.add("hidden");
const setLoading = (isLoading) => {
    loadingEl.classList.toggle("hidden", !isLoading);
    searchBtn.disabled = isLoading;
    locationBtn.disabled = isLoading;
};

// DATA FETCHING of cities from an API
const getCoords = async (city) => {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    if (!res.ok) throw new Error("Network error - could not reach server");
    const data = await res.json();
    if (!data.results || data.results.length === 0) throw new Error("City not found");
    console.log("Coords for", city, data.results[0]);
    return data.results[0];
};
//fetching data from a weather API
const getWeather = async (lat, lon) => {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto`);
    if (!res.ok) throw new Error("Weather API failed");
    return await res.json();
};

// RENDERING - using textContent + createElement
const renderCurrent = (data, cityName, country) => {
    const cur = data.current;
    const info = weatherCodes[cur.weather_code] || { desc: "Unknown", emoji: "🌡️", bg: "cloudy" };

    // Background by condition + night
    let bg = info.bg;
    if (cur.is_day === 0) bg = "night";
    document.body.className = bg;
    if (document.body.classList.contains("dark")) document.body.classList.add("dark");

    document.getElementById("cityName").textContent = cityName + ", " + country;
    document.getElementById("condition").textContent = info.desc;
    document.getElementById("weatherIcon").textContent = info.emoji;
    document.getElementById("temp").textContent = formatTemp(cur.temperature_2m);
    document.getElementById("feelsLike").textContent = formatTemp(cur.apparent_temperature);
    document.getElementById("humidity").textContent = `${cur.relative_humidity_2m}%`;
    document.getElementById("wind").textContent = `${cur.wind_speed_10m} km/h`;
    document.getElementById("sunrise").textContent = formatTime(data.daily.sunrise[0]);
    document.getElementById("sunset").textContent = formatTime(data.daily.sunset[0]);

    currentCard.classList.remove("hidden");
};

const renderForecast = (data) => {
    forecastEl.innerHTML = "";
    data.daily.time.forEach((day, i) => {
        const info = weatherCodes[data.daily.weather_code[i]] || { emoji: "🌡️" };
        const card = document.createElement("div");
        card.className = "forecast-card";

        const dayEl = document.createElement("p");
        dayEl.textContent = formatDay(day);
        const iconEl = document.createElement("p");
        iconEl.textContent = info.emoji;
        const tempEl = document.createElement("p");
        tempEl.textContent = `${formatTemp(data.daily.temperature_2m_max[i])} / ${formatTemp(data.daily.temperature_2m_min[i])}`;

        card.appendChild(dayEl);
        card.appendChild(iconEl);
        card.appendChild(tempEl);
        forecastEl.appendChild(card);
    });
    forecastSection.classList.remove("hidden");
};

// RECENT SEARCHES
const saveRecent = (city) => {
    recent = [city, ...recent.filter(c => c.toLowerCase() !== city.toLowerCase())].slice(0, 5);
    localStorage.setItem("recent", JSON.stringify(recent));
    renderRecent();
};
const renderRecent = () => {
    recentEl.innerHTML = "";
    recent.forEach(city => {
        const btn = document.createElement("button");
        btn.className = "recent-btn";
        btn.textContent = city;
        btn.addEventListener("click", () => loadWeatherForCity(city));
        recentEl.appendChild(btn);
    });
};

// MAIN FLOW
const loadWeatherForCity = async (city) => {
    if (!city) { showError("Please enter a city name"); return; }
    hideError();
    setLoading(true);
    try {
        const place = await getCoords(city);
        const weather = await getWeather(place.latitude, place.longitude);
        lastWeatherData = weather;
        lastCity = { name: place.name, country: place.country };
        localStorage.setItem("lastCity", place.name);
        renderCurrent(weather, place.name, place.country);
        renderForecast(weather);
        saveRecent(place.name);
        console.log("Weather loaded for", place.name);
    } catch (err) {
        showError(err.message);
    } finally {
        setLoading(false);
    }
};

const loadWeatherForCoords = async (lat, lon) => {
    hideError();
    setLoading(true);
    try {
        const weather = await getWeather(lat, lon);
        lastWeatherData = weather;
        lastCity = { name: "Your Location", country: "" };
        renderCurrent(weather, "Your Location", "");
        renderForecast(weather);
    } catch (err) {
        showError("Could not get weather for your location");
    } finally {
        setLoading(false);
    }
};

// EVENTS
searchBtn.addEventListener("click", () => loadWeatherForCity(cityInput.value.trim()));
cityInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") loadWeatherForCity(cityInput.value.trim());
});

locationBtn.addEventListener("click", () => {
    if (!navigator.geolocation) { showError("Geolocation not supported"); return; }
    navigator.geolocation.getCurrentPosition(
        (pos) => loadWeatherForCoords(pos.coords.latitude, pos.coords.longitude),
        () => showError("Location permission denied - please allow location or search by city")
    );
});

unitBtn.addEventListener("click", () => {
    unit = unit === "celsius" ? "fahrenheit" : "celsius";
    localStorage.setItem("unit", unit);
    unitBtn.textContent = unit === "celsius" ? "°C / °F" : "°F / °C";
    console.log("Unit changed to", unit);
    // Re-render without new request
    if (lastWeatherData && lastCity) {
        renderCurrent(lastWeatherData, lastCity.name, lastCity.country);
        renderForecast(lastWeatherData);
    }
});

themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
});

// ON LOAD - load last city
unitBtn.textContent = unit === "celsius" ? "°C / °F" : "°F / °C";
renderRecent();
const savedCity = localStorage.getItem("lastCity");
if (savedCity) {
    cityInput.value = savedCity;
    loadWeatherForCity(savedCity);
} else {
    loadWeatherForCity("Nairobi");
}
