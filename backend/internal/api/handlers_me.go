package api

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"diza_finalavanzada/backend/internal/db"
)

func (a *App) me(w http.ResponseWriter, r *http.Request) {
	h := r.Header.Get("Authorization")
	if h == "" || !strings.HasPrefix(h, "Bearer ") {
		http.Error(w, "unauthorized", http.StatusUnauthorized); return
	}
	tokenStr := strings.TrimPrefix(h, "Bearer ")
	tok, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) { return a.JWT, nil })
	if err != nil || !tok.Valid {
		http.Error(w, "unauthorized", http.StatusUnauthorized); return
	}
	claims, _ := tok.Claims.(jwt.MapClaims)
	sub, _ := claims["sub"].(string)
	var u db.User
	if err := a.DB.First(&u, "id = ?", sub).Error; err != nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized); return
	}
	b, _ := json.Marshal(u)
	writeJSON(w, http.StatusOK, b)
}