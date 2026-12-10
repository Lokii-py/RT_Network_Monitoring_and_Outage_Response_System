
const dashboardLink = document.getElementById("dashboard-link");
const devicesLink = document.getElementById("devices-link");

const dashboardPage = document.getElementById("dashboard-page");
const devicesPage = document.getElementById("devices-page");


dashboardLink.addEventListener("click", function(event) {
    event.preventDefault();

    dashboardPage.hidden = false;
    devicesPage.hidden = true;

    dashboardLink.classList.add("active");
    devicesLink.classList.remove("active");

    loadDashboard();
});


devicesLink.addEventListener("click", function(event) {
    event.preventDefault();

    dashboardPage.hidden = true;
    devicesPage.hidden = false;

    dashboardLink.classList.remove("active");
    devicesLink.classList.add("active");

    loadDevices();
});


loadDashboard();
