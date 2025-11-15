package api

import (
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"diza_finalavanzada/backend/internal/db"
)

func SeedOnce(g *gorm.DB) {
	var c int64
	g.Model(&db.User{}).Count(&c)
	if c == 0 {
		pw, _ := bcrypt.GenerateFromPassword([]byte("P4ssw0rd!"), 12)
		g.Create(&db.User{
			Email:    "supervisor@amestris.gov",
			Password: string(pw),
			Name:     "Roy Mustang",
			Role:     db.RoleSupervisor,
		})
	}

	g.FirstOrCreate(&db.Material{Name: "Mercurio"}, db.Material{Name: "Mercurio"})
	g.FirstOrCreate(&db.Material{Name: "Azufre"}, db.Material{Name: "Azufre"})
	g.FirstOrCreate(&db.Material{Name: "Cobre"}, db.Material{Name: "Cobre"})

	var ac int64
	g.Model(&db.Alchemist{}).Count(&ac)
	if ac == 0 {
		g.Create(&db.Alchemist{Name: "Edward Elric", Rank: "Master", Skills: db.StringSlice{"metal","seal"}, Active: true})
		g.Create(&db.Alchemist{Name: "Alphonse Elric", Rank: "Adept", Skills: db.StringSlice{"defense"}, Active: true})
	}

	var mc int64
	g.Model(&db.Mission{}).Count(&mc)
	if mc == 0 {
		g.Create(&db.Mission{Title: "Inspección laboratorio #3", Description: "Verificar stocks", Status:"OPEN", CreatedAt: time.Now()})
	}
}