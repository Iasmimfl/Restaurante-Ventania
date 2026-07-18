-- backup original: restaurante3.sql
-- Moved para database/backups/ em reorganização

-- (conteúdo original preservado)
-- SELECIONANDO TABELAS
SELECT * FROM cliente;
SELECT * FROM prato;
SELECT * FROM mesa;
SELECT * FROM funcionario;
SELECT * FROM despesa;
SELECT * FROM pedido;
SELECT * FROM item_pedido;

-- MAIS DADOS 

INSERT INTO cliente (nome_cliente, telefone, data_nascimento) VALUES
('Lucas Martins','61999990005','1993-04-12'),
('Beatriz Fernandes','61999990006','1997-09-21'),
('Rafael Carvalho','61999990007','1991-02-18');

INSERT INTO prato (nome_prato, preco_prato, categoria) VALUES
('Pizza Portuguesa',48,'Pizza'),
('Pizza Quatro Queijos',49,'Pizza'),
('Pizza Frango com Catupiry',50,'Pizza');

INSERT INTO mesa (numero_mesa, capacidade, status) VALUES
(5,4,'livre'),
(6,4,'livre'),
(7,2,'livre');

INSERT INTO funcionario (nome_funcionario,cargo,telefone,data_contratacao,salario) VALUES
('Marcos Silva','Garçom','61988880005','2024-03-10',1800);

INSERT INTO despesa (descricao,valor,data_despesa) VALUES
('Compra de carne',850,'2026-03-01'),
('Compra de verduras',300,'2026-03-01');

INSERT INTO pedido (id_cliente,id_mesa,data_pedido,status,id_funcionario) VALUES
(5,3,'2026-03-12','pago',2);

INSERT INTO item_pedido (id_pedido,id_prato,quantidade) VALUES
(4,2,1);

UPDATE prato SET estoque = 15 WHERE id_prato = 1;
UPDATE prato SET estoque = 10 WHERE id_prato = 2;
UPDATE prato SET estoque = 8  WHERE id_prato = 3;
