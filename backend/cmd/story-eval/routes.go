package main

import (
	"context"
	"encoding/json"
	"errors"
	"os"

	"sneepcut/backend-go/internal/aiprovider"
	"sneepcut/backend-go/internal/airouting"
)

// fileRoutes replays an exported model choice, so an evaluation can compare
// models or reproduce the routing of a running installation.
type fileRoutes map[aiprovider.Task]airouting.Route

func loadRoutes(path string) (airouting.Store, error) {
	if path == "" {
		return nil, nil
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, errors.New("model routes file could not be read")
	}
	var routes fileRoutes
	if err = json.Unmarshal(raw, &routes); err != nil {
		return nil, errors.New(`model routes file must be {"task":{"provider":"openrouter","model":"..."}}`)
	}
	return routes, nil
}

func (r fileRoutes) Load(context.Context) (airouting.Configuration, error) {
	routes := make(map[aiprovider.Task]airouting.Route, len(r))
	for task, route := range r {
		routes[task] = route
	}
	return airouting.Configuration{Version: 1, Routes: routes}, nil
}

func (fileRoutes) Save(context.Context, int64, map[aiprovider.Task]airouting.Route, string, string) (airouting.Configuration, error) {
	return airouting.Configuration{}, errors.New("evaluation routes are read-only")
}
