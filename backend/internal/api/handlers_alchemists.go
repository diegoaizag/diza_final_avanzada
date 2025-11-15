package api

import (
	"encoding/json"
	"net/http"

	"github.com/gorilla/mux"

	"diza_finalavanzada/backend/internal/db"
)

func (a *App) createAlchemist(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name   string   `json:"name"`
		Rank   string   `json:"rank"`
		Skills []string `json:"skills"`
		Active bool     `json:"active"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest); return
	}
	al := db.Alchemist{
		Name:   in.Name,
		Rank:   in.Rank,
		Skills: in.Skills,
		Active: in.Active,
	}
	if err := a.DB.Create(&al).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError); return
	}
	b, _ := json.Marshal(al)
	writeJSON(w, http.StatusCreated, b)
}

func (a *App) listAlchemists(w http.ResponseWriter, r *http.Request) {
	var list []db.Alchemist
	a.DB.Order("created_at desc").Find(&list)
	b, _ := json.Marshal(list)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) updateAlchemist(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]

	var al db.Alchemist
	if err := a.DB.First(&al, "id = ?", id).Error; err != nil {
		http.NotFound(w, r); return
	}

	var in struct {
		Name   *string   `json:"name"`
		Rank   *string   `json:"rank"`
		Skills *[]string `json:"skills"`
		Active *bool     `json:"active"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest); return
	}

	if in.Name != nil { al.Name = *in.Name }
	if in.Rank != nil { al.Rank = *in.Rank }
	if in.Skills != nil { al.Skills = *in.Skills }
	if in.Active != nil { al.Active = *in.Active }

	if err := a.DB.Save(&al).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError); return
	}
	b, _ := json.Marshal(al)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) deleteAlchemist(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	if err := a.DB.Delete(&db.Alchemist{}, "id = ?", id).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError); return
	}
	w.WriteHeader(http.StatusNoContent)
}