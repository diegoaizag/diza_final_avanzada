package api

import (
	"encoding/json"
	"net/http"

	"github.com/gorilla/mux"
	"diza_finalavanzada/backend/internal/db"
)

func (a *App) createMaterial(w http.ResponseWriter, r *http.Request) {
	var in struct{ Name string; Stock int }
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest); return
	}
	m := db.Material{Name: in.Name, Stock: in.Stock}
	if err := a.DB.Create(&m).Error; err != nil {
		http.Error(w, err.Error(), http.StatusConflict); return
	}
	b, _ := json.Marshal(m); writeJSON(w, http.StatusCreated, b)
}

func (a *App) listMaterials(w http.ResponseWriter, r *http.Request) {
	var out []db.Material
	a.DB.Order("created_at desc").Find(&out)
	b, _ := json.Marshal(out); writeJSON(w, http.StatusOK, b)
}

func (a *App) getMaterial(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	var m db.Material
	if err := a.DB.First(&m, "id = ?", id).Error; err != nil {
		http.NotFound(w, r); return
	}
	b, _ := json.Marshal(m); writeJSON(w, http.StatusOK, b)
}

func (a *App) updateMaterial(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	var m db.Material
	if err := a.DB.First(&m, "id = ?", id).Error; err != nil {
		http.NotFound(w, r); return
	}
	var in struct{ Name *string; Stock *int }
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "bad request", http.StatusBadRequest); return
	}
	if in.Name != nil { m.Name = *in.Name }
	if in.Stock != nil { m.Stock = *in.Stock }
	a.DB.Save(&m)
	b, _ := json.Marshal(m); writeJSON(w, http.StatusOK, b)
}

func (a *App) deleteMaterial(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	a.DB.Delete(&db.Material{}, "id = ?", id)
	w.WriteHeader(http.StatusNoContent)
}