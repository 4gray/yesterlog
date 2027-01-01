package io.github.fourgray.yesterlog;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Adds up today's own worklogs in Jira, so time logged on the computer counts too. */
final class JiraDay {
    private static final int TIMEOUT_MS = 20_000;
    private static final int PAGE = 1000;

    private final String site;
    private final String authorization;
    private final String accountId;

    JiraDay(String site, JSONObject login) throws JSONException {
        this.site = site;
        accountId = login.getString("accountId");
        String user = login.getString("email").trim() + ":" + login.getString("token").trim();
        authorization = "Basic " + Base64.getEncoder().encodeToString(user.getBytes(StandardCharsets.UTF_8));
    }

    int minutes(Calendar now) throws IOException, JSONException {
        Calendar start = (Calendar) now.clone();
        start.set(Calendar.HOUR_OF_DAY, 0);
        start.set(Calendar.MINUTE, 0);
        start.set(Calendar.SECOND, 0);
        start.set(Calendar.MILLISECOND, 0);
        Calendar end = shifted(start, 1);

        // Jira reads the dates in its own time zone for the person, so a day is added on either side.
        String jql = "worklogAuthor = currentUser() AND worklogDate >= \"" + Day.key(shifted(start, -1))
                + "\" AND worklogDate <= \"" + Day.key(end) + "\"";
        String search = "/rest/api/3/search/jql?maxResults=100&fields=summary&jql=" + URLEncoder.encode(jql, "UTF-8");
        long seconds = 0;
        String next = "";
        do {
            JSONObject page = read(next.isEmpty() ? search : search + "&nextPageToken=" + URLEncoder.encode(next, "UTF-8"));
            JSONArray issues = page.getJSONArray("issues");
            for (int i = 0; i < issues.length(); i++) {
                seconds += secondsOn(issues.getJSONObject(i).getString("key"), start.getTimeInMillis(), end.getTimeInMillis());
            }
            next = page.isNull("nextPageToken") ? "" : page.getString("nextPageToken");
        } while (!next.isEmpty());
        return Math.round(seconds / 60f);
    }

    private long secondsOn(String key, long start, long end) throws IOException, JSONException {
        long seconds = 0;
        int read = 0;
        while (true) {
            JSONObject page = read("/rest/api/3/issue/" + URLEncoder.encode(key, "UTF-8") + "/worklog?maxResults=" + PAGE
                    + "&startAt=" + read + "&startedAfter=" + (start - 1) + "&startedBefore=" + end);
            JSONArray worklogs = page.getJSONArray("worklogs");
            for (int i = 0; i < worklogs.length(); i++) {
                JSONObject worklog = worklogs.getJSONObject(i);
                JSONObject author = worklog.optJSONObject("author");
                if (author != null && accountId.equals(author.optString("accountId"))) seconds += worklog.getLong("timeSpentSeconds");
            }
            read += worklogs.length();
            if (worklogs.length() == 0 || read >= page.getInt("total")) return seconds;
        }
    }

    private JSONObject read(String path) throws IOException, JSONException {
        HttpURLConnection connection = (HttpURLConnection) new URL(site + path).openConnection();
        try {
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Authorization", authorization);
            if (connection.getResponseCode() != 200) throw new IOException("Jira answered " + connection.getResponseCode());
            try (InputStream body = connection.getInputStream()) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                byte[] buffer = new byte[16 * 1024];
                for (int count; (count = body.read(buffer)) >= 0; ) bytes.write(buffer, 0, count);
                return new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static Calendar shifted(Calendar day, int days) {
        Calendar next = (Calendar) day.clone();
        next.add(Calendar.DATE, days);
        return next;
    }
}
