import Foundation

private struct Issues: Decodable {
    struct Issue: Decodable { let key: String }
    let issues: [Issue]
    let nextPageToken: String?
}

private struct Worklogs: Decodable {
    struct Worklog: Decodable {
        struct Author: Decodable { let accountId: String? }
        let author: Author?
        let timeSpentSeconds: Int
    }
    let total: Int
    let worklogs: [Worklog]
}

/// Adds up today's own worklogs in Jira, in minutes, so time logged on the computer counts too.
func readJiraDay(_ login: Shared.Login, now: Date) async throws -> Int {
    let start = Day.calendar.startOfDay(for: now)
    let end = Day.calendar.date(byAdding: .day, value: 1, to: start)!
    let before = Day.calendar.date(byAdding: .day, value: -1, to: start)!

    // Jira reads the dates in its own time zone for the person, so a day is added on either side.
    let jql = "worklogAuthor = currentUser() AND worklogDate >= \"\(Day.key(before))\" AND worklogDate <= \"\(Day.key(end))\""
    var issues: [Issues.Issue] = []
    var next: String?
    repeat {
        var query = ["jql": jql, "maxResults": "100", "fields": "summary"]
        query["nextPageToken"] = next
        let page: Issues = try await read(login, "/rest/api/3/search/jql", query)
        issues += page.issues
        next = page.nextPageToken
    } while next != nil

    var seconds = 0
    for issue in issues {
        var count = 0
        while true {
            let page: Worklogs = try await read(login, "/rest/api/3/issue/\(issue.key)/worklog", [
                "startAt": String(count),
                "maxResults": "1000",
                "startedAfter": String(Int(start.timeIntervalSince1970 * 1000) - 1),
                "startedBefore": String(Int(end.timeIntervalSince1970 * 1000)),
            ])
            seconds += page.worklogs.filter { $0.author?.accountId == login.accountId }.reduce(0) { $0 + $1.timeSpentSeconds }
            count += page.worklogs.count
            if page.worklogs.isEmpty || count >= page.total { break }
        }
    }
    return Int((Double(seconds) / 60).rounded())
}

private func read<Answer: Decodable>(_ login: Shared.Login, _ path: String, _ query: [String: String]) async throws -> Answer {
    guard var address = URLComponents(string: login.site) else { throw URLError(.badURL) }
    address.path = path
    address.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
    // URLComponents leaves a plus as it is, which a server reads as a space.
    address.percentEncodedQuery = address.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
    guard let url = address.url else { throw URLError(.badURL) }
    var request = URLRequest(url: url, timeoutInterval: 15)
    request.setValue("application/json", forHTTPHeaderField: "Accept")
    request.setValue("Basic " + Data("\(login.email):\(login.token)".utf8).base64EncodedString(), forHTTPHeaderField: "Authorization")
    let (data, response) = try await URLSession.shared.data(for: request)
    guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    return try JSONDecoder().decode(Answer.self, from: data)
}
