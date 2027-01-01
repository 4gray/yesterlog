package io.github.fourgray.yesterlog;

import java.util.Calendar;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What the widget knows about today. The app writes it (src/widget.ts), {@link JiraDay} renews it. */
final class Day {
    final int logged;
    final int target;
    final boolean isWorkday;
    /** False when the last reading is from another day. */
    final boolean isKnown;
    /** When these numbers last matched Jira, in milliseconds. */
    final long readAt;

    private Day(int logged, int target, boolean isWorkday, boolean isKnown, long readAt) {
        this.logged = logged;
        this.target = target;
        this.isWorkday = isWorkday;
        this.isKnown = isKnown;
        this.readAt = readAt;
    }

    int left() {
        return Math.max(0, target - logged);
    }

    static Day of(JSONObject state, Calendar now) throws JSONException {
        boolean isKnown = state.getString("day").equals(key(now));
        JSONArray workingDays = state.getJSONArray("workingDays");
        // Calendar counts from Sunday as 1, Yesterlog from Monday as 1.
        int weekday = (now.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1;
        boolean isWorkday = false;
        for (int i = 0; i < workingDays.length(); i++) isWorkday |= workingDays.getInt(i) == weekday;
        int logged = isKnown ? state.getInt("minutes") + state.getInt("waiting") : 0;
        return new Day(logged, state.getInt("target"), isWorkday, isKnown, state.getLong("readAt"));
    }

    static String key(Calendar day) {
        return String.format(Locale.ROOT, "%tF", day);
    }

    /** 105 is "1h 45m", 120 is "2h", 30 is "30m": as src/time.ts writes it. */
    static String duration(int minutes) {
        int hours = minutes / 60;
        int rest = minutes % 60;
        if (hours == 0) return rest + "m";
        return rest == 0 ? hours + "h" : String.format(Locale.ROOT, "%dh %02dm", hours, rest);
    }
}
