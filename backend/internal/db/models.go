package db

import (
	"database/sql/driver"
	"encoding/json"
	"time"

	"gorm.io/gorm"
)

type Role string

const (
	RoleSupervisor Role = "SUPERVISOR"
	RoleAlchemist  Role = "ALCHEMIST"
)

type User struct {
	ID        string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Email     string `gorm:"uniqueIndex"`
	Password  string
	Name      string
	Role      Role `gorm:"type:text"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

type Alchemist struct {
	ID        string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Name      string
	Rank      string
	Skills    StringSlice `gorm:"type:jsonb"`
	Active    bool
	CreatedAt time.Time
	UpdatedAt time.Time
}

type Material struct {
	ID        string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Name      string
	Stock     int
	CreatedAt time.Time
	UpdatedAt time.Time
}

type Mission struct {
	ID          string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	Title       string
	Description string
	Status      string
	AssignedID  *string
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

type Transmutation struct {
	ID            string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	AlchemistID   string
	Input         JSONB
	Result        string
	EstimatedCost float64
	Status        string
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

type Audit struct {
	ID        string `gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	ActorID   *string
	Action    string
	Entity    string
	EntityID  string
	Meta      JSONB
	CreatedAt time.Time
}

// JSON helpers
type StringSlice []string

func (s *StringSlice) Scan(v interface{}) error { return json.Unmarshal(v.([]byte), s) }
func (s StringSlice) Value() (driver.Value, error) { return json.Marshal(s) }

type JSONB map[string]any

func (j *JSONB) Scan(v interface{}) error { return json.Unmarshal(v.([]byte), j) }
func (j JSONB) Value() (driver.Value, error) { return json.Marshal(j) }

func AutoMigrate(g *gorm.DB) {
	g.Exec(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`)
	_ = g.AutoMigrate(&User{}, &Alchemist{}, &Material{}, &Mission{}, &Transmutation{}, &Audit{})
}