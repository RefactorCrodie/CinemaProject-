<?php

class movie_rest {

    private static $TMDB_API_KEY = "0f2a9d387080c38d2246f0d2bdc959ad";
    private static $TMDB_BASE    = "https://api.themoviedb.org/3";

    // ----------------------------------------------------------------
    // POST/GET  ?method=searchMovie&query=Inception
    // Calls TMDB, stores result, returns JSON
    // ----------------------------------------------------------------
    public static function searchMovie($query) {
        try {
            // Build TMDB search request
            $searchUrl = self::$TMDB_BASE . "/search/movie?api_key=" . self::$TMDB_API_KEY
                       . "&query=" . urlencode($query) . "&language=en-US&page=1";

            $request_json = json_encode(["query" => $query, "url" => $searchUrl]);

            // Fetch from TMDB
            $ch = curl_init();
            curl_setopt($ch, CURLOPT_URL, $searchUrl);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 10);
            $raw = curl_exec($ch);
            $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($raw === false || $httpCode !== 200) {
                $retData["status"]  = 1;
                $retData["message"] = "TMDB request failed (HTTP $httpCode)";
                return json_encode($retData);
            }

            $tmdbData = json_decode($raw, true);

            if (empty($tmdbData["results"])) {
                $retData["status"]  = 1;
                $retData["message"] = "No results found for '$query'";
                return json_encode($retData);
            }

            // Grab first result and enrich with trailer
            $movie  = $tmdbData["results"][0];
            $movieId = $movie["id"];

            // Get trailer
            $trailerUrl = self::$TMDB_BASE . "/movie/$movieId/videos?api_key=" . self::$TMDB_API_KEY;
            $ch2 = curl_init();
            curl_setopt($ch2, CURLOPT_URL, $trailerUrl);
            curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch2, CURLOPT_TIMEOUT, 10);
            $trailerRaw = curl_exec($ch2);
            curl_close($ch2);

            $trailerKey = null;
            if ($trailerRaw) {
                $trailerData = json_decode($trailerRaw, true);
                foreach ($trailerData["results"] as $video) {
                    if ($video["type"] === "Trailer" && $video["site"] === "YouTube") {
                        $trailerKey = $video["key"];
                        break;
                    }
                }
            }

            // Build our response object
            $responseObj = [
                "id"           => $movie["id"],
                "title"        => $movie["title"],
                "release_date" => $movie["release_date"] ?? "N/A",
                "vote_average" => $movie["vote_average"] ?? 0,
                "overview"     => $movie["overview"] ?? "",
                "poster_path"  => $movie["poster_path"]
                                  ? "https://image.tmdb.org/t/p/w500" . $movie["poster_path"]
                                  : null,
                "trailer_key"  => $trailerKey,
                "all_results"  => array_slice($tmdbData["results"], 0, 5)
            ];

            $response_json = json_encode($responseObj);

            // Store in DB
            EXEC_SQL(
                "INSERT INTO searches (search_term, request_json, response_json) VALUES (?,?,?)",
                $query,
                $request_json,
                $response_json
            );

            $retData["status"]   = 0;
            $retData["message"]  = "Success";
            $retData["result"]   = $responseObj;
            return json_encode($retData);

        } catch (Exception $e) {
            $retData["status"]  = 1;
            $retData["message"] = $e->getMessage();
            return json_encode($retData);
        }
    }

    // ----------------------------------------------------------------
    // GET ?method=getHistory
    // Returns list of past searches from DB (no TMDB call)
    // ----------------------------------------------------------------
    public static function getHistory() {
        try {
            $rows = GET_SQL(
                "SELECT id, search_term, timestamp FROM searches ORDER BY timestamp DESC LIMIT 50"
            );
            $retData["status"]  = 0;
            $retData["message"] = "";
            $retData["result"]  = $rows;
            return json_encode($retData);
        } catch (Exception $e) {
            $retData["status"]  = 1;
            $retData["message"] = $e->getMessage();
            return json_encode($retData);
        }
    }

    // ----------------------------------------------------------------
    // GET ?method=getSearchById&id=5
    // Returns stored JSON for a past search (NO TMDB call)
    // ----------------------------------------------------------------
    public static function getSearchById($id) {
        try {
            $rows = GET_SQL(
                "SELECT id, search_term, timestamp, request_json, response_json FROM searches WHERE id=?",
                $id
            );
            if (empty($rows)) {
                $retData["status"]  = 1;
                $retData["message"] = "Search ID not found";
                return json_encode($retData);
            }
            $row = $rows[0];
            $retData["status"]   = 0;
            $retData["message"]  = "";
            $retData["result"]   = [
                "id"          => $row["id"],
                "search_term" => $row["search_term"],
                "timestamp"   => $row["timestamp"],
                "movie"       => json_decode($row["response_json"], true)
            ];
            return json_encode($retData);
        } catch (Exception $e) {
            $retData["status"]  = 1;
            $retData["message"] = $e->getMessage();
            return json_encode($retData);
        }
    }
}
