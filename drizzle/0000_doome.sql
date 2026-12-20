CREATE TABLE rooms (
 code TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, host TEXT NOT NULL, guest TEXT,
 game TEXT NOT NULL, stage INTEGER NOT NULL, version INTEGER NOT NULL, seen INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX active_rooms ON rooms(seen);
--> statement-breakpoint
CREATE TABLE gestures (
 room TEXT NOT NULL REFERENCES rooms(ref) ON DELETE CASCADE,
 player INTEGER NOT NULL, n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, data TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX player_stream ON gestures(room,player,n);
--> statement-breakpoint
CREATE INDEX active_gestures ON gestures(at);
--> statement-breakpoint
CREATE TABLE sessions (
 id TEXT PRIMARY KEY, mode TEXT NOT NULL, stage INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE songs (
 id TEXT PRIMARY KEY, source TEXT UNIQUE NOT NULL, payload TEXT NOT NULL,
 plays INTEGER NOT NULL DEFAULT 0, counts TEXT NOT NULL DEFAULT '{}', 
 serial INTEGER NOT NULL DEFAULT 0, last TEXT, updated INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE counters (type TEXT PRIMARY KEY, n INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE listeners (id TEXT PRIMARY KEY, seen INTEGER NOT NULL);

