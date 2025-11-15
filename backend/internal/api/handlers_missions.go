package api

import (
	"encoding/json"
	"net/http"

	"github.com/gorilla/mux"
	"diza_finalavanzada/backend/internal/db"
)

func (a *App) createMission(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Title       string
		Description string
		AssignedID  *string
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest); return
	}
	m := db.Mission{
		Title:       in.Title,
		Description: in.Description,
		Status:      "OPEN",
		AssignedID:  in.AssignedID,
	}
	if err := a.DB.Create(&m).Error; err != nil {
		http.Error(w, err.Error(), http.StatusConflict); return
	}
	a.EventHub.Broadcast <- `{"type":"mission.created","title":"` + in.Title + `"}`
	b, _ := json.Marshal(m); writeJSON(w, http.StatusCreated, b)
}

func (a *App) listMissions(w http.ResponseWriter, r *http.Request) {
	var out []db.Mission
	a.DB.Order("created_at desc").Find(&out)
	b, _ := json.Marshal(out); writeJSON(w, http.StatusOK, b)
}

func (a *App) getMission(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	var m db.Mission
	if err := a.DB.First(&m, "id = ?", id).Error; err != nil {
		http.NotFound(w, r); return
	}
	b, _ := json.Marshal(m); writeJSON(w, http.StatusOK, b)
}

func (a *App) updateMission(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	var m db.Mission
	if err := a.DB.First(&m, "id = ?", id).Error; err != nil {
		http.NotFound(w, r); return
	}
	var in struct{ Title, Description, Status *string }
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest); return
	}
	if in.Title != nil { m.Title = *in.Title }
	if in.Description != nil { m.Description = *in.Description }
	if in.Status != nil { m.Status = *in.Status }
	a.DB.Save(&m)
	b, _ := json.Marshal(m); writeJSON(w, http.StatusOK, b)
}

func (a *App) deleteMission(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	a.DB.Delete(&db.Mission{}, "id = ?", id)
	w.WriteHeader(http.StatusNoContent)
}