   const form = document.getElementById("form");
    const table = document.getElementById("rankingTable");

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const subject = document.getElementById("subject").value;
      const res = await fetch(`/api/subjects/${encodeURIComponent(subject)}/ranking`);
      const data = await res.json();

      table.innerHTML = "";
      data.forEach(row => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><a href="profesor.html?id=${row.id}">${row.name}</a></td>
          <td>${row.subject}</td>
          <td>${row.avg_score ? row.avg_score.toFixed(2) : "-"}</td>
          <td>${row.total_ratings}</td>
        `;
        table.appendChild(tr);
      });
    });