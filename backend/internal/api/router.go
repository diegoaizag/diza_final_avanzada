package api

import (
	"net/http"
	"strings"
	"time"
	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/mux"
	"gorm.io/gorm"
)

type App struct {
	DB       *gorm.DB
	JWT      []byte
	EventHub *Hub
}

func NewRouter(gdb *gorm.DB, _ interface{}, corsOrigins []string, jwtSecret []byte) http.Handler {
	hub := NewHub()
	go hub.Run()

	a := &App{DB: gdb, JWT: jwtSecret, EventHub: hub}

	r := mux.NewRouter()
	r.Use(corsMiddleware(corsOrigins))

	// Health / docs / SSE
	r.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("ok"))
	})
	r.Path("/openapi.json").Handler(http.FileServer(http.Dir("./backend")))
	r.HandleFunc("/docs", DocsHandler)
	r.HandleFunc("/events", a.eventsSSE)

	// Auth
	r.HandleFunc("/auth/register", a.register).Methods("POST", "OPTIONS")
	r.HandleFunc("/auth/login", a.login).Methods("POST", "OPTIONS")

	// Protected API
	api := r.PathPrefix("/api").Subrouter()
	api.Use(a.authMiddleware)

	// Me
	api.HandleFunc("/me", a.me).Methods("GET", "OPTIONS")

	// Materials
	api.HandleFunc("/materials", a.createMaterial).Methods("POST", "OPTIONS")
	api.HandleFunc("/materials", a.listMaterials).Methods("GET", "OPTIONS")
	api.HandleFunc("/materials/{id}", a.getMaterial).Methods("GET", "OPTIONS")
	api.HandleFunc("/materials/{id}", a.updateMaterial).Methods("PUT", "PATCH", "OPTIONS")
	api.HandleFunc("/materials/{id}", a.deleteMaterial).Methods("DELETE", "OPTIONS")

	// Missions
	api.HandleFunc("/missions", a.createMission).Methods("POST", "OPTIONS")
	api.HandleFunc("/missions", a.listMissions).Methods("GET", "OPTIONS")
	api.HandleFunc("/missions/{id}", a.getMission).Methods("GET", "OPTIONS")
	api.HandleFunc("/missions/{id}", a.updateMission).Methods("PUT", "PATCH", "OPTIONS")
	api.HandleFunc("/missions/{id}", a.deleteMission).Methods("DELETE", "OPTIONS")

	// Alchemists
	api.HandleFunc("/alchemists", a.createAlchemist).Methods("POST", "OPTIONS")
	api.HandleFunc("/alchemists", a.listAlchemists).Methods("GET", "OPTIONS")
	api.HandleFunc("/alchemists/{id}", a.updateAlchemist).Methods("PUT", "PATCH", "OPTIONS")
	api.HandleFunc("/alchemists/{id}", a.deleteAlchemist).Methods("DELETE", "OPTIONS")

	// Transmutations
	api.HandleFunc("/transmutations", a.requestTransmutation).Methods("POST", "OPTIONS")
	api.HandleFunc("/transmutations", a.listTransmutations).Methods("GET", "OPTIONS")
	api.HandleFunc("/transmutations/{id}/approve", a.approveTransmutation).Methods("POST", "OPTIONS")
	api.HandleFunc("/transmutations/{id}/reject", a.rejectTransmutation).Methods("POST", "OPTIONS")

	// Audits
	api.HandleFunc("/audits", a.listAudits).Methods("GET", "OPTIONS")

	// catch-all OPTIONS
	r.Methods(http.MethodOptions).HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})

	return r
}

func corsMiddleware(allowed []string) mux.MiddlewareFunc {
	origins := map[string]struct{}{}
	for _, o := range allowed {
		origins[o] = struct{}{}
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")
			if _, ok := origins[origin]; ok || len(origins) == 0 {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
				w.Header().Set("Access-Control-Allow-Credentials", "true")
				w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
				w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS,PATCH")
			}
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func (a *App) authMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := r.Header.Get("Authorization")
		if h == "" || !strings.HasPrefix(h, "Bearer ") {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		tokenStr := strings.TrimPrefix(h, "Bearer ")
		tok, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) { return a.JWT, nil })
		if err != nil || !tok.Valid {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, code int, b []byte) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write(b)
}

func (a *App) eventsSSE(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	// Evita buffering en proxies/reverse proxies (nginx, etc.)
	w.Header().Set("X-Accel-Buffering", "no")

	flusher, ok := w.(http.Flusher)
	if !ok { http.Error(w, "stream unsupported", http.StatusInternalServerError); return }

	ch := make(chan string, 1)
	a.EventHub.Register <- ch
	defer func() { a.EventHub.Unregister <- ch }()

	// Sugerir al navegador cada cuánto reintentar
	w.Write([]byte("retry: 15000\n"))
	// Enviar un comentario inicial para “abrir” el stream y forzar flush
	w.Write([]byte(": init\n\n"))
	flusher.Flush()

	t := time.NewTicker(15 * time.Second)
	defer t.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case msg := <-ch:
			w.Write([]byte("data: " + msg + "\n\n"))
			flusher.Flush()
		case <-t.C:
			// keepalive para mantener la conexión viva
			w.Write([]byte(": keepalive\n\n"))
			flusher.Flush()
		}
	}
}