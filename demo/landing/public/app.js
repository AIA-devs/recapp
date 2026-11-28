const list = document.getElementById("reviews-list");
const error = document.getElementById("reviews-error");

function stars(rating) {
  return "★★★★★".slice(0, rating) + "☆☆☆☆☆".slice(0, 5 - rating);
}

function reviewCard(review) {
  const card = document.createElement("figure");
  card.className = "review";
  const rating = document.createElement("div");
  rating.className = "stars";
  rating.textContent = stars(review.rating);
  rating.setAttribute("aria-label", `Rated ${review.rating} out of 5`);
  const text = document.createElement("blockquote");
  text.textContent = review.text;
  const author = document.createElement("figcaption");
  author.textContent = review.author;
  card.append(rating, text, author);
  return card;
}

async function loadReviews() {
  try {
    const response = await fetch("/api/reviews");
    if (!response.ok) throw new Error(String(response.status));
    list.replaceChildren(...(await response.json()).map(reviewCard));
  } catch {
    error.hidden = false;
  }
}

loadReviews();
