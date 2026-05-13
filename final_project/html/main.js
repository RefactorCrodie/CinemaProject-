/* =========================================================
   CineSearch — main.js
   All AJAX via jQuery $.ajax with .done/.fail
   ========================================================= */

$(document).ready(function () {

  /* ---------- Mark active nav link ---------- */
  var page = window.location.pathname.split('/').pop() || 'index.html';
  $('.nav-link').each(function () {
    if ($(this).attr('href') === page) $(this).addClass('active');
  });

  /* =====================================================
     DASHBOARD PAGE
     ===================================================== */
  if ($('#search-form').length) {

    $('#search-form').on('submit', function (e) {
      e.preventDefault();
      var query = $('#movie-query').val().trim();
      if (!query) return;
      doMovieSearch(query);
    });

    function doMovieSearch(query) {
      showStatus('<span class="spinner-border spinner-border-sm me-2" role="status"></span> Searching TMDB for "' + escHtml(query) + '"…');
      $('#dashboard').hide();
      $('#search-alert').hide();

      $.ajax({
        url: 'movie.php/searchMovie',
        method: 'GET',
        data: { query: query }
      })
      .done(function (data) {
        hideStatus();
        if (data.status !== 0) {
          showAlert(data.message || 'Search failed.', 'error');
          return;
        }
        renderDashboard(data.result);
      })
      .fail(function (xhr) {
        hideStatus();
        showAlert('Network error: ' + xhr.statusText, 'error');
      });
    }

    function renderDashboard(movie) {
      // Poster
      if (movie.poster_path) {
        $('#movie-poster').html('<img src="' + movie.poster_path + '" alt="' + escHtml(movie.title) + ' poster">');
      } else {
        $('#movie-poster').html('<div class="no-poster">🎬</div>');
      }

      // Title + meta
      $('#movie-title').text(movie.title);
      $('#movie-release').text(movie.release_date ? movie.release_date.split('-')[0] : 'N/A');
      var rating = parseFloat(movie.vote_average) || 0;
      $('#movie-rating').text(rating.toFixed(1) + ' / 10');
      $('#movie-stars').text(starsFor(rating));

      // Overview
      $('#movie-overview').text(movie.overview || 'No overview available.');

      // Trailer
      if (movie.trailer_key) {
        $('#trailer-container').html(
          '<div class="trailer-embed">' +
          '<iframe src="https://www.youtube.com/embed/' + movie.trailer_key + '" ' +
          'allowfullscreen title="' + escHtml(movie.title) + ' Trailer"></iframe>' +
          '</div>'
        );
        $('#trailer-section').show();
      } else {
        $('#trailer-section').hide();
      }

      $('#dashboard').fadeIn(300);
    }

    window.renderDashboard = renderDashboard;
  }

  /* =====================================================
     HISTORY PAGE
     ===================================================== */
  if ($('#history-list').length) {
    loadHistory();

    function loadHistory() {
      showStatus('<span class="spinner-border spinner-border-sm me-2" role="status"></span> Loading history…');
      $.ajax({
        url: 'movie.php/getHistory',
        method: 'GET'
      })
      .done(function (data) {
        hideStatus();
        if (data.status !== 0) {
          showAlert(data.message || 'Could not load history.', 'error');
          return;
        }
        renderHistory(data.result);
      })
      .fail(function (xhr) {
        hideStatus();
        showAlert('Network error: ' + xhr.statusText, 'error');
      });
    }

    function renderHistory(items) {
      var $list = $('#history-list').empty();
      if (!items || items.length === 0) {
        $list.html('<p style="color:var(--muted)">No searches yet. <a href="dashboard.html">Search for a movie!</a></p>');
        return;
      }
      $.each(items, function (i, item) {
        var $col = $('<div class="col-sm-6 col-lg-4">');
        var $card = $('<div class="history-item">')
          .attr('data-id', item.id)
          .html(
            '<div class="hi-term">🔍 ' + escHtml(item.search_term) + '</div>' +
            '<div class="hi-title">Search #' + item.id + '</div>' +
            '<div class="hi-time">🕐 ' + escHtml(item.timestamp) + '</div>'
          );
        $card.on('click', function () {
          replaySearch(item.id, item.search_term);
        });
        $col.append($card);
        $list.append($col);
      });
    }

    function replaySearch(id, term) {
      showStatus('<span class="spinner-border spinner-border-sm me-2" role="status"></span> Loading stored result for "' + escHtml(term) + '"… (no TMDB call)');
      $('#replay-dashboard').hide();
      $('#search-alert').hide();

      $.ajax({
        url: 'movie.php/getSearchById',
        method: 'GET',
        data: { id: id }
      })
      .done(function (data) {
        hideStatus();
        if (data.status !== 0) {
          showAlert(data.message || 'Could not load result.', 'error');
          return;
        }
        renderReplay(data.result);
      })
      .fail(function (xhr) {
        hideStatus();
        showAlert('Network error: ' + xhr.statusText, 'error');
      });
    }

    function renderReplay(result) {
      var movie = result.movie;
      if (!movie) { showAlert('Stored data is empty.', 'error'); return; }

      if (movie.poster_path) {
        $('#replay-poster').html('<img src="' + movie.poster_path + '" alt="poster">');
      } else {
        $('#replay-poster').html('<div class="no-poster">🎬</div>');
      }

      $('#replay-title').text(movie.title || 'Unknown');
      $('#replay-release').text((movie.release_date || '').split('-')[0] || 'N/A');
      var rating = parseFloat(movie.vote_average) || 0;
      $('#replay-rating').text(rating.toFixed(1) + ' / 10');
      $('#replay-stars').text(starsFor(rating));
      $('#replay-overview').text(movie.overview || 'No overview available.');
      $('#replay-term').text('Search term: "' + result.search_term + '" — loaded from database, no TMDB call made.');

      if (movie.trailer_key) {
        $('#replay-trailer-container').html(
          '<div class="trailer-embed">' +
          '<iframe src="https://www.youtube.com/embed/' + movie.trailer_key + '" ' +
          'allowfullscreen title="' + escHtml(movie.title) + ' Trailer"></iframe>' +
          '</div>'
        );
        $('#replay-trailer-section').show();
      } else {
        $('#replay-trailer-section').hide();
      }

      $('#replay-dashboard').fadeIn(300);
      $('html, body').animate({ scrollTop: $('#replay-dashboard').offset().top - 80 }, 400);
    }
  }

  /* =====================================================
     HELPERS
     ===================================================== */
  function showStatus(html) {
    $('#status-msg').html(html).show();
  }
  function hideStatus() {
    $('#status-msg').hide();
  }
  function showAlert(msg, type) {
    var cls = type === 'error' ? 'alert-error' : 'alert-success';
    $('#search-alert').attr('class', 'alert ' + cls).text(msg).show();
  }
  function escHtml(str) {
    return $('<div>').text(str).html();
  }
  function starsFor(rating) {
    var n = Math.round(rating / 2);
    return '★'.repeat(Math.min(n, 5)) + '☆'.repeat(Math.max(0, 5 - n));
  }
});
