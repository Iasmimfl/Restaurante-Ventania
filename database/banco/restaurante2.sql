-- backup original: restaurante2.sql
-- Moved para database/backups/ em reorganização

-- (conteúdo original preservado)
update pedido
set status = 'pago'
where id_pedido = 1;

update mesa
set status = 'livre'
where id_mesa = 2;

update cliente
set data_nascimento = '1995-03-10'
where id_cliente = 1;

UPDATE cliente
SET data_nascimento = '1998-07-22'
WHERE id_cliente = 2;UPDATE cliente
SET data_nascimento = '1992-11-05'
WHERE id_cliente = 3;

UPDATE cliente
SET data_nascimento = '2000-01-18'
WHERE id_cliente = 4;

select * from pedido;
select * from item_pedido;
select * from prato;
select * from cliente;

-- Join

-- Questão 1
SELECT 
cliente.nome_cliente,
pedido.id_pedido
FROM cliente
JOIN pedido
ON cliente.id_cliente = pedido.id_cliente;

-- Questão 2
SELECT 
pedido.id_pedido,
funcionario.nome_funcionario
FROM pedido
JOIN funcionario
ON pedido.id_funcionario = funcionario.id_funcionario;

-- Questão 3
SELECT 
pedido.id_pedido,
prato.nome_prato
FROM pedido
JOIN item_pedido
ON pedido.id_pedido = item_pedido.id_pedido
JOIN prato
ON item_pedido.id_prato = prato.id_prato;

-- Questão 4
SELECT 
item_pedido.id_pedido,
prato.nome_prato,
prato.preco_prato
FROM item_pedido
JOIN prato
ON item_pedido.id_prato = prato.id_prato;

-- AULA DIA 19/03/26
-- PEDIDOS REALIZADOS
SELECT 
pedido.id_pedido,
cliente.nome_cliente,
pedido.data_pedido
FROM pedido
JOIN cliente 
ON pedido.id_cliente = cliente.id_cliente;

-- PRATOS VENDIDOS
SELECT 
prato.nome_prato,
item_pedido.quantidade
FROM item_pedido
JOIN prato 
ON item_pedido.id_prato = prato.id_prato;

-- PEDIDOS POR CLIENTE
SELECT 
cliente.nome_cliente,
pedido.id_pedido
FROM cliente
JOIN pedido 
ON cliente.id_cliente = pedido.id_cliente;

-- PEDIDOS POR MESA

SELECT 
mesa.numero_mesa,
pedido.id_pedido
FROM mesa
JOIN pedido 
ON mesa.id_mesa = pedido.id_mesa;

-- 20/03/2026 
-- CLINETE QUE MAIS GASTOU
SELECT 
cliente.nome_cliente,
SUM(prato.preco_prato * item_pedido.quantidade) AS total_gasto
FROM cliente
JOIN pedido ON cliente.id_cliente = pedido.id_cliente
JOIN item_pedido ON pedido.id_pedido = item_pedido.id_pedido
JOIN prato ON item_pedido.id_prato = prato.id_prato
GROUP BY cliente.nome_cliente
ORDER BY total_gasto DESC
LIMIT 1;

-- MESAS QUE NUNCA RECEBERAM PEDIDOS 
SELECT 
mesa.numero_mesa
FROM mesa
LEFT JOIN pedido 
ON mesa.id_mesa = pedido.id_mesa
WHERE pedido.id_pedido IS NULL;

-- PEDIDO COM MAIOR VALOR TOTAL

SELECT 
pedido.id_pedido,
SUM(prato.preco_prato * item_pedido.quantidade) AS total
FROM pedido
JOIN item_pedido ON pedido.id_pedido = item_pedido.id_pedido
JOIN prato ON item_pedido.id_prato = prato.id_prato
GROUP BY pedido.id_pedido
ORDER BY total DESC
LIMIT 1;

-- NOME DO CLIENTE + TOTAL DE PEDIDOS + VALOR TOTAL  GASTOS

SELECT 
cliente.nome_cliente,
COUNT(DISTINCT pedido.id_pedido) AS total_pedidos,
SUM(prato.preco_prato * item_pedido.quantidade) AS total_gasto
FROM cliente
JOIN pedido ON cliente.id_cliente = pedido.id_cliente
JOIN item_pedido ON pedido.id_pedido = item_pedido.id_pedido
JOIN prato ON item_pedido.id_prato = prato.id_prato
GROUP BY cliente.nome_cliente
ORDER BY total_gasto DESC;

-- MÉDIA DE VALOR DOS PEDIDOS

SELECT 
AVG(total_pedido) AS media_pedidos
FROM (
    SELECT 
    pedido.id_pedido,
    SUM(prato.preco_prato * item_pedido.quantidade) AS total_pedido
    FROM pedido
    JOIN item_pedido ON pedido.id_pedido = item_pedido.id_pedido
    JOIN prato ON item_pedido.id_prato = prato.id_prato
    GROUP BY pedido.id_pedido
) AS subconsulta;
