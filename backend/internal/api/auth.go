package api

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"diza_finalavanzada/backend/internal/db"
)

type loginReq struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type registerReq struct {
	Email    string `json:"email"`
	Name     string `json:"name"`
	Role     string `json:"role"`     // "SUPERVISOR" | "ALCHEMIST"
	Password string `json:"password"` // claro: se hashea
}

func (a *App) register(w http.ResponseWriter, r *http.Request) {
	var in registerReq
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest); return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), 12)
	if err != nil {
		http.Error(w, "hash error", http.StatusInternalServerError); return
	}
	u := db.User{
		Email:    in.Email,
		Password: string(hash),
		Name:     in.Name,
		Role:     db.Role(in.Role),
	}
	if err := a.DB.Create(&u).Error; err != nil {
		http.Error(w, err.Error(), http.StatusConflict); return
	}
	writeJSON(w, http.StatusCreated, []byte(`{"ok":true}`))
}

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	var in loginReq
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest); return
	}

	var u db.User
	if err := a.DB.Where("email = ?", in.Email).First(&u).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			http.Error(w, "invalid credentials", http.StatusUnauthorized); return
		}
		http.Error(w, err.Error(), http.StatusInternalServerError); return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(in.Password)); err != nil {
		http.Error(w, "invalid credentials", http.StatusUnauthorized); return
	}

	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"sub": u.ID,
		"exp": time.Now().Add(8 * time.Hour).Unix(),
	})
	tokStr, err := tok.SignedString(a.JWT)
	if err != nil {
		http.Error(w, "token error", http.StatusInternalServerError); return
	}
	b, _ := json.Marshal(struct{ Token string `json:"token"` }{Token: tokStr})
	writeJSON(w, http.StatusOK, b)
}