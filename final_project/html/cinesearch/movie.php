<?php
error_reporting(E_ALL);
ini_set('display_errors', 0);

$DBSTRING = "sqlite:cse383.db";
include "sql.inc";
include "movie.class.php";

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET,POST,OPTIONS");
header("content-type: application/json");
header("Access-Control-Allow-Headers: Content-Type");

require_once "RestServer.php";

// Auto-create searches table if missing
try {
    global $dbconn;
    $dbconn->exec("CREATE TABLE IF NOT EXISTS searches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        search_term TEXT NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        request_json TEXT,
        response_json TEXT
    )");
} catch (Exception $e) { /* already exists */ }

$method = str_replace("/", "", $_SERVER["PATH_INFO"] ?? "");
if (empty($method)) {
    $method = $_REQUEST["method"] ?? "";
}
$METHOD = $method;

$rest = new RestServer(new movie_rest(), $method);
$rest->handle();
