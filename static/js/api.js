// שכבת תקשורת עם השרת (REST API)
const API = {
  async _fetch(url, opts = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...opts,
    });
    let data = null;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) {
      const msg = (data && data.error) ? data.error : `שגיאה (${res.status})`;
      throw new Error(msg);
    }
    return data;
  },

  getStats()            { return this._fetch("/api/stats"); },
  getPlayers()          { return this._fetch("/api/players"); },
  getPlayer(id)         { return this._fetch(`/api/players/${id}`); },
  createPlayer(data)    { return this._fetch("/api/players", { method: "POST", body: JSON.stringify(data) }); },
  updatePlayer(id, d)   { return this._fetch(`/api/players/${id}`, { method: "PUT", body: JSON.stringify(d) }); },
  deletePlayer(id)      { return this._fetch(`/api/players/${id}`, { method: "DELETE" }); },
  uploadPhoto(id, img)  { return this._fetch(`/api/players/${id}/photo`, { method: "POST", body: JSON.stringify({ image: img }) }); },
  deletePhoto(id)       { return this._fetch(`/api/players/${id}/photo`, { method: "DELETE" }); },

  buildTeams(payload)   { return this._fetch("/api/teams/build", { method: "POST", body: JSON.stringify(payload) }); },
  recomputeTeams(p)     { return this._fetch("/api/teams/recompute", { method: "POST", body: JSON.stringify(p) }); },

  getGames()            { return this._fetch("/api/games"); },
  getGame(id)           { return this._fetch(`/api/games/${id}`); },
  createGame(data)      { return this._fetch("/api/games", { method: "POST", body: JSON.stringify(data) }); },
  updateGame(id, d)     { return this._fetch(`/api/games/${id}`, { method: "PUT", body: JSON.stringify(d) }); },
  deleteGame(id)        { return this._fetch(`/api/games/${id}`, { method: "DELETE" }); },
};
