import {index,integer,sqliteTable,text} from "drizzle-orm/sqlite-core";
export const rooms=sqliteTable("rooms",{
 code:text("code").primaryKey(),
 ref:text("ref").notNull().unique(),
 host:text("host").notNull(),
 guest:text("guest"),
 hostSeen:integer("host_seen").notNull().default(0),
 guestSeen:integer("guest_seen").notNull().default(0),
 handoff:text("handoff"),
 game:text("game").notNull(),
 stage:integer("stage").notNull(),
 version:integer("version").notNull(),
 seen:integer("seen").notNull()
},t=>[index("active_rooms").on(t.seen)]);
export const gestures=sqliteTable("gestures",{
 room:text("room").notNull().references(()=>rooms.ref,{onDelete:"cascade"}),
 player:integer("player").notNull(),
 n:integer("n").primaryKey({autoIncrement:true}),
 at:integer("at").notNull(),
 data:text("data").notNull(),
},t=>[index("player_stream").on(t.room,t.player,t.n),index("active_gestures").on(t.at)]);
export const sessions=sqliteTable("sessions",{id:text("id").primaryKey(),mode:text("mode").notNull(),stage:integer("stage").notNull()});
export const songs=sqliteTable("songs",{
 id:text("id").primaryKey(),
 source:text("source").notNull().unique(),
 payload:text("payload").notNull(),
 plays:integer("plays").notNull().default(0),
 counts:text("counts").notNull().default('{}'),
 serial:integer("serial").notNull().default(0),
 last:text("last"),
 updated:integer("updated").notNull().default(0)
});
export const counters=sqliteTable("counters",{type:text("type").primaryKey(),n:integer("n").notNull()});
export const listeners=sqliteTable("listeners",{id:text("id").primaryKey(),seen:integer("seen").notNull()});


export const shows=sqliteTable("shows",{
 guestCode:text("guest_code").unique(),
 ticket:text("ticket").primaryKey(),
 secret:text("secret").notNull().unique(),
 state:text("state").notNull(),
 version:integer("version").notNull(),
 score:text("score"),
 seen:integer("seen").notNull()
}, t=>[index("active_shows").on(t.seen)]);

// One sealed service credential for the installation, separate from public stats.
export const lyricService=sqliteTable("lyric_service",{
 id:text("id").primaryKey(),
 sealed:text("sealed").notNull()
});

// A short reservation keeps both musicians on the same live melody.
export const guitarPlans=sqliteTable("guitar_plans",{
  scope:text("scope").primaryKey(),
  expires:integer("expires").notNull(),
  plan:text("plan")
},t=>[index("expired_plans").on(t.expires)]);

// Anonymous, first-party reporting. Keys are independent of player and room credentials.
export const visitors=sqliteTable("visit_browsers",{
 id:text("id").primaryKey(),
 first:integer("first_seen").notNull(),
 last:integer("last_seen").notNull()
},t=>[index("visit_expiry").on(t.last)]);
export const activity=sqliteTable("visit_activity",{
 id:text("id").primaryKey(),
 visitor:text("visitor").notNull(),
 visit:text("visit").notNull(),
 at:integer("at").notNull(),
 device:text("device").notNull(),
 browser:text("browser").notNull(),
 area:text("area").notNull(),
 views:integer("views").notNull(),
 opens:integer("opens").notNull(),
 duration:integer("duration").notNull(),
 clicks:integer("clicks").notNull(),
 touch:integer("touch").notNull(),
 mouse:integer("mouse").notNull(),
 cells:text("cells").notNull(),
 targets:text("targets").notNull(),
 features:text("features").notNull(),
 play:text("play_key"),
 mode:text("mode"),
 stage:integer("stage"),
 finished:integer("finished"),
 evidence:text("evidence")
},t=>[index("visit_period").on(t.at),index("visit_play").on(t.play,t.at)]);

// Explicit feedback is separate from passive activity. Only preset choices.
export const feedback=sqliteTable("player_feedback",{
 id:text("id").primaryKey(),
 at:integer("at").notNull(),
 mode:text("mode").notNull(),
 stage:integer("stage").notNull(),
 device:text("device").notNull(),
 finished:integer("finished").notNull(),
 goal:integer("goal").notNull(),
 guitar:integer("guitar").notNull(),
 obstacle:integer("obstacle").notNull(),
 priority:integer("priority").notNull(),
 again:integer("again").notNull()
},t=>[index("feedback_period").on(t.at)]);
export const aiCounts=sqliteTable("ai_activity",{
 bucket:text("bucket").primaryKey(),
 at:integer("at").notNull(),
 kind:text("kind").notNull(),
 outcome:text("outcome").notNull(),
 n:integer("n").notNull()
},t=>[index("ai_period").on(t.at)]);
