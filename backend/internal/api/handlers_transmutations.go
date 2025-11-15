package api

import (
	"encoding/json"
	"net/http"

	"github.com/gorilla/mux"

	"diza_finalavanzada/backend/internal/db"
)

func (a *App) requestTransmutation(w http.ResponseWriter, r *http.Request) {
	var in struct{
		AlchemistID string
		Input       []struct{ MaterialID string; Qty int }
		Goal        string
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest); return
	}
	tr := db.Transmutation{
		AlchemistID:  in.AlchemistID,
		Input:        toJSONB(in),
		Result:       in.Goal,
		Status:       "PENDING",
		EstimatedCost: float64(len(in.Input)) * 12.5,
	}
	if err := a.DB.Create(&tr).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError); return
	}
	a.EventHub.Broadcast <- `{"type":"transmutation.requested","id":"`+tr.ID+`"}`
	b, _ := json.Marshal(tr); writeJSON(w, http.StatusCreated, b)
}

func (a *App) listTransmutations(w http.ResponseWriter, r *http.Request) {
	var list []db.Transmutation
	a.DB.Order("created_at desc").Find(&list)
	b, _ := json.Marshal(list); writeJSON(w, http.StatusOK, b)
}

func toJSONB(in any) db.JSONB {
	b, _ := json.Marshal(in)
	var m map[string]any
	_ = json.Unmarshal(b, &m)
	return db.JSONB(m)
}

func (a *App) approveTransmutation(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]

	var tr db.Transmutation
	if err := a.DB.First(&tr, "id = ?", id).Error; err != nil {
		http.Error(w, "transmutation not found", http.StatusNotFound)
		return
	}

	tr.Status = "APPROVED"
	if err := a.DB.Save(&tr).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// Registrar auditoría y evento SSE
	audit(a.DB, r, "approve", "transmutation", tr.ID, db.JSONB{
		"status": "APPROVED",
	})
		a.EventHub.Broadcast <- `{"type":"transmutation.approved","id":"` + tr.ID + `"}`

	b, _ := json.Marshal(tr)
	writeJSON(w, http.StatusOK, b)
}

func (a *App) rejectTransmutation(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]

	var tr db.Transmutation
	if err := a.DB.First(&tr, "id = ?", id).Error; err != nil {
		http.Error(w, "transmutation not found", http.StatusNotFound)
		return
	}

	tr.Status = "REJECTED"
	if err := a.DB.Save(&tr).Error; err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	audit(a.DB, r, "reject", "transmutation", tr.ID, db.JSONB{
		"status": "REJECTED",
	})
		a.EventHub.Broadcast <- `{"type":"transmutation.rejected","id":"` + tr.ID + `"}`

	b, _ := json.Marshal(tr)
	writeJSON(w, http.StatusOK, b)
}