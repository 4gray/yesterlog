package io.github.fourgray.yesterlog;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;
import java.util.Calendar;
import org.json.JSONObject;

/** Reads Jira for the widget as soon as there is a connection. */
public final class RefreshJob extends JobService {
    private static final int ID = 1;
    /** Jira's search lists a new worklog late, so for a while the app knows better. */
    private static final long APP_KNOWS_MS = 5 * 60_000;

    static void schedule(Context context) {
        JobInfo job = new JobInfo.Builder(ID, new ComponentName(context, RefreshJob.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .build();
        context.getSystemService(JobScheduler.class).schedule(job);
    }

    @Override
    public boolean onStartJob(JobParameters parameters) {
        new Thread(() -> {
            try {
                refresh();
            } catch (Exception error) {
                // The last known day stays; the next update tries again.
                Log.w(TodayWidget.TAG, "Jira was not read", error);
            }
            TodayWidget.showAll(this);
            jobFinished(parameters, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters parameters) {
        return true;
    }

    private void refresh() throws Exception {
        String before = WidgetStore.read(this);
        JSONObject login = before == null ? null : WidgetStore.login(this);
        if (login == null) return;
        JSONObject state = new JSONObject(before);
        Calendar now = Calendar.getInstance();
        String today = Day.key(now);
        boolean isToday = today.equals(state.getString("day"));
        if (isToday && now.getTimeInMillis() - state.getLong("readAt") < APP_KNOWS_MS) return;
        int minutes = new JiraDay(state.getString("site"), login).minutes(now);
        state.put("day", today).put("minutes", minutes).put("readAt", now.getTimeInMillis());
        if (!isToday) state.put("waiting", 0);
        WidgetStore.renew(this, before, state);
    }
}
