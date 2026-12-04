
-- SINGULARITY: SAMPLE DATABASE DATA
-- Insert parent records before dependent records.


-- 1. NETWORK_SITE

INSERT INTO NETWORK_SITE (site_id, building_name, floor, room)
VALUES
(1, 'Main Office', '1', '101'),
(2, 'Main Office', '1', '102'),
(3, 'Main Office', '2', '201'),
(4, 'Main Office', '2', '202'),
(5, 'Branch Office', '1', '301'),
(6, 'Branch Office', '1', '302'),
(7, 'Branch Office', '2', '401'),
(8, 'Branch Office', '2', '402')
ON CONFLICT DO NOTHING;


-- 2. SERVICE

INSERT INTO SERVICE (service_id, service_name, criticality_level)
VALUES
(1, 'Internet Access', 5),
(2, 'Office Wi-Fi', 4),
(3, 'Internal Network', 5),
(4, 'Guest Wi-Fi', 2),
(5, 'VoIP', 4)
ON CONFLICT DO NOTHING;


-- 3. TECHNICIAN

INSERT INTO TECHNICIAN
(technician_id, first_name, middle_name, last_name, email)
VALUES
(1, 'Alex', NULL, 'Morgan', 'alex@example.com'),
(2, 'Sarah', NULL, 'Lee', 'sarah@example.com'),
(3, 'David', NULL, 'Kim', 'david@example.com'),
(4, 'Emily', NULL, 'Clark', 'emily@example.com')
ON CONFLICT DO NOTHING;


-- 4. NETWORK_DEVICE

INSERT INTO NETWORK_DEVICE
(device_id, site_id, management_ip, hostname, model, manufacturer)
VALUES
(101, 1, '192.168.1.1', 'RTR-01', 'ISR 4331', 'Cisco'),
(102, 2, '192.168.1.2', 'SW-01', 'Catalyst 9200', 'Cisco'),
(103, 3, '192.168.1.3', 'AP-01', 'U6 Pro', 'Ubiquiti'),
(104, 4, '192.168.1.4', 'AP-02', 'U6 Pro', 'Ubiquiti'),
(105, 5, '192.168.2.1', 'RTR-02', 'ISR 4331', 'Cisco'),
(106, 6, '192.168.2.2', 'SW-02', 'Catalyst 9200', 'Cisco'),
(107, 7, '192.168.2.3', 'AP-03', 'U6 Lite', 'Ubiquiti'),
(108, 8, '192.168.2.4', 'SW-03', 'Catalyst 2960', 'Cisco')
ON CONFLICT DO NOTHING;


-- 5. ROUTER

INSERT INTO ROUTER (device_id, routing_protocol)
VALUES
(101, 'OSPF'),
(105, 'OSPF')
ON CONFLICT DO NOTHING;


-- 6. SWITCH

INSERT INTO SWITCH (device_id, port_count)
VALUES
(102, 24),
(106, 24),
(108, 48)
ON CONFLICT DO NOTHING;


-- 7. ACCESS_POINT

INSERT INTO ACCESS_POINT (device_id, SSID)
VALUES
(103, 'Main-Office-WiFi'),
(104, 'Main-Guest-WiFi'),
(107, 'Branch-Office-WiFi')
ON CONFLICT DO NOTHING;


-- 8. TECHNICIAN_SKILLS

INSERT INTO TECHNICIAN_SKILLS (technician_id, skill)
VALUES
(1, 'Routing'),
(1, 'Switching'),
(2, 'Wireless Networking'),
(3, 'Network Troubleshooting'),
(3, 'Routing'),
(4, 'Switching')
ON CONFLICT DO NOTHING;


-- 9. DEPENDS_ON

INSERT INTO DEPENDS_ON
(dependent_device_id, upstream_device_id)
VALUES
(102, 101),
(103, 102),
(104, 102),
(106, 105),
(107, 106),
(108, 106)
ON CONFLICT DO NOTHING;


-- 10. SUPPORTS

INSERT INTO SUPPORTS (service_id, device_id)
VALUES
(1, 101),
(1, 105),
(2, 103),
(2, 107),
(3, 102),
(3, 106),
(3, 108),
(4, 104),
(5, 101),
(5, 102)
ON CONFLICT DO NOTHING;


-- 11. DEVICE_OBSERVATION

INSERT INTO DEVICE_OBSERVATION
(device_id, observed_at, status, latency_ms, packet_loss_pct)
VALUES
(101, '2026-12-04 09:00:00', 'UP', 12, 0.0),
(101, '2026-12-04 10:00:00', 'UP', 14, 0.0),
(102, '2026-12-04 09:00:00', 'UP', 18, 0.2),
(102, '2026-12-04 10:00:00', 'DOWN', NULL, 100.0),
(103, '2026-12-04 09:00:00', 'UP', 25, 0.5),
(103, '2026-12-04 10:00:00', 'DEGRADED', 210, 12.3),
(104, '2026-12-04 09:00:00', 'UP', 20, 0.1),
(104, '2026-12-04 10:00:00', 'DOWN', NULL, 100.0),
(105, '2026-12-04 09:00:00', 'UP', 15, 0.0),
(105, '2026-12-04 10:00:00', 'UP', 16, 0.0),
(106, '2026-12-04 09:00:00', 'UP', 19, 0.0),
(106, '2026-12-04 10:00:00', 'UP', 18, 0.0),
(107, '2026-12-04 09:00:00', 'UP', 28, 0.3),
(107, '2026-12-04 10:00:00', 'DEGRADED', 160, 8.5),
(108, '2026-12-04 09:00:00', 'UP', 22, 0.0),
(108, '2026-12-04 10:00:00', 'UP', 24, 0.0)
ON CONFLICT DO NOTHING;


-- 12. INCIDENT

INSERT INTO INCIDENT
(incident_id, start_time, end_time, severity, status, description)
VALUES
(1001, '2026-12-04 09:50:00', NULL, 5, 'OPEN',
 'Main office switch is unreachable'),

(1002, '2026-12-04 09:55:00', NULL, 3, 'INVESTIGATING',
 'Branch office wireless network has packet loss'),

(1003, '2026-12-03 14:00:00',
 '2026-12-03 15:00:00', 2, 'RESOLVED',
 'Branch network experienced temporary latency')
ON CONFLICT DO NOTHING;


-- 13. AFFECTS

INSERT INTO AFFECTS (device_id, incident_id)
VALUES
(102, 1001),
(103, 1001),
(104, 1001),
(107, 1002),
(106, 1003)
ON CONFLICT DO NOTHING;


-- 14. WORK_ORDER

INSERT INTO WORK_ORDER
(work_order_id, incident_id, created_at,
 priority, status, description, completed_at)
VALUES
(2001, 1001, '2026-12-04 10:00:00',
 5, 'IN PROGRESS', 'Investigate main office switch', NULL),

(2002, 1002, '2026-12-04 10:05:00',
 3, 'OPEN', 'Diagnose wireless packet loss', NULL),

(2003, 1003, '2026-12-03 14:10:00',
 2, 'COMPLETED', 'Resolve branch network latency',
 '2026-12-03 15:00:00')
ON CONFLICT DO NOTHING;


-- 15. ASSIGNED_TO

INSERT INTO ASSIGNED_TO (work_order_id, technician_id)
VALUES
(2001, 1),
(2001, 4),
(2002, 2),
(2003, 3)
ON CONFLICT DO NOTHING;
