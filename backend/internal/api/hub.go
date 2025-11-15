package api

type Hub struct {
	Register   chan chan string
	Unregister chan chan string
	Broadcast  chan string
	clients    map[chan string]struct{}
}

func NewHub() *Hub {
	return &Hub{
		Register: make(chan chan string),
		Unregister: make(chan chan string),
		Broadcast: make(chan string),
		clients: map[chan string]struct{}{},
	}
}

func (h *Hub) Run() {
	for {
		select {
		case c := <-h.Register:
			h.clients[c] = struct{}{}
		case c := <-h.Unregister:
			delete(h.clients,c)
			close(c)
		case msg := <-h.Broadcast:
			for c := range h.clients { c <- msg }
		}
	}
}