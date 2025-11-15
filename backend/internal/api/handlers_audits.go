package api

import (
	"encoding/json"
	"net/http"

	"diza_finalavanzada/backend/internal/db"
)

func (a *App) listAudits(w http.ResponseWriter, r *http.Request) {
	var list []db.Audit
	a.DB.Order("created_at desc").Limit(200).Find(&list)
	b, _ := json.Marshal(list); writeJSON(w, http.StatusOK, b)
}